import { env } from '$env/dynamic/private';
import { userFromForm, validateUser } from '$lib/admin/user-form';
import { getAccountStore } from '$lib/auth/account-store';
import { hashPassword, normalizeLogin } from '$lib/auth/admins';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	if (locals.admin?.role !== 'superuser') error(403, 'A superuser has to manage accounts.');
	const login = normalizeLogin(params.login);
	const account = await (await getAccountStore()).get(login);
	if (!account) error(404, 'No account with that login');
	return {
		account: { login: account.login, role: account.role, disabled: account.disabled },
		self: locals.admin.login === account.login
	};
};

export const actions: Actions = {
	save: async ({ request, params, locals }) => {
		if (locals.admin?.role !== 'superuser') error(403, 'A superuser has to manage accounts.');
		const login = normalizeLogin(params.login);
		const draft = userFromForm(await request.formData(), login);
		const parsed = validateUser(draft, {
			creating: false,
			envLogin: env.SUPERUSER_LOGIN ?? '',
			self: locals.admin?.login === login
		});
		if (!parsed.ok) return fail(400, { draft, error: parsed.error });
		const store = await getAccountStore();
		const existing = await store.get(login);
		if (!existing) error(404, 'No account with that login');
		await store.save({
			login,
			role: parsed.role,
			disabled: parsed.disabled,
			passwordHash: parsed.password ? await hashPassword(parsed.password) : existing.passwordHash
		});
		redirect(303, `/admin/users/${encodeURIComponent(login)}`);
	},
	delete: async ({ params, locals }) => {
		if (locals.admin?.role !== 'superuser') error(403, 'A superuser has to manage accounts.');
		const login = normalizeLogin(params.login);
		if (locals.admin.login === login)
			error(400, 'You cannot delete the account you are signed in with.');
		await (await getAccountStore()).delete(login);
		redirect(303, '/admin/users');
	}
};
