import { env } from '$env/dynamic/private';
import { getAccountStore } from '$lib/auth/account-store';
import {
	ADMIN_COOKIE,
	adminNext,
	authenticate,
	signAdmin,
	superuserConfigured
} from '$lib/auth/admins';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';

const MAX_AGE = 60 * 60 * 12;

export const actions: Actions = {
	login: async ({ request, cookies, url }) => {
		const data = await request.formData();
		const login = String(data.get('login') ?? '');
		const password = String(data.get('password') ?? '');
		if (!superuserConfigured(env.SUPERUSER_LOGIN, env.SUPERUSER_PASS) || !env.SUPERUSER_PASS) {
			return fail(503, {
				login,
				error:
					'Set SUPERUSER_LOGIN and SUPERUSER_PASS on the server. This sign-in does not use MembershipWorks.'
			});
		}
		let store;
		try {
			store = await getAccountStore();
		} catch {
			return fail(503, { login, error: 'The account list is not available.' });
		}
		const session = await authenticate({
			login,
			password,
			envLogin: env.SUPERUSER_LOGIN,
			envPass: env.SUPERUSER_PASS,
			store
		});
		if (!session) return fail(401, { login, error: 'Those credentials are not an archive admin.' });
		cookies.set(ADMIN_COOKIE, signAdmin(session.login, session.generation, env.SUPERUSER_PASS), {
			path: '/admin',
			httpOnly: true,
			sameSite: 'lax',
			secure: url.protocol === 'https:',
			maxAge: MAX_AGE
		});
		redirect(303, adminNext(String(data.get('next') ?? '')));
	},
	logout: async ({ cookies }) => {
		cookies.delete(ADMIN_COOKIE, { path: '/admin' });
		redirect(303, '/admin/login');
	}
};
