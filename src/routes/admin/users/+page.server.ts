import { env } from '$env/dynamic/private';
import { getAccountStore } from '$lib/auth/account-store';
import { normalizeLogin } from '$lib/auth/admins';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const accounts = await (await getAccountStore()).list();
	return {
		envLogin: normalizeLogin(env.SUPERUSER_LOGIN ?? ''),
		accounts: accounts.map(({ login, role, disabled }) => ({ login, role, disabled }))
	};
};
