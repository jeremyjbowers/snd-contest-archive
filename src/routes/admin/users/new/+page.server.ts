import { env } from '$env/dynamic/private';
import { userFromForm, validateUser } from '$lib/admin/user-form';
import { getAccountStore } from '$lib/auth/account-store';
import { hashPassword } from '$lib/auth/admins';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, locals }) => {
		if (locals.admin?.role !== 'superuser') error(403, 'A superuser has to manage accounts.');
		const draft = userFromForm(await request.formData(), null);
		const parsed = validateUser(draft, {
			creating: true,
			envLogin: env.SUPERUSER_LOGIN ?? '',
			self: false
		});
		if (!parsed.ok) return fail(400, { draft, error: parsed.error });
		const store = await getAccountStore();
		if (await store.get(parsed.login))
			return fail(400, { draft, error: 'That login already exists.' });
		await store.save({
			login: parsed.login,
			passwordHash: await hashPassword(parsed.password ?? ''),
			role: parsed.role,
			disabled: false
		});
		redirect(303, `/admin/users/${encodeURIComponent(parsed.login)}`);
	}
};
