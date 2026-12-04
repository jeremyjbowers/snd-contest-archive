import { normalizeLogin, validLogin, type AdminRole } from '$lib/auth/admins';

export type UserDraft = {
	login: string;
	role: string;
	password: string;
	disabled: boolean;
};

export function userFromForm(data: FormData, login: string | null): UserDraft {
	return {
		login: login ?? String(data.get('login') ?? ''),
		role: String(data.get('role') ?? ''),
		password: String(data.get('password') ?? ''),
		disabled: data.get('disabled') === 'on'
	};
}

export function validateUser(
	input: UserDraft,
	options: { creating: boolean; envLogin: string; self: boolean }
):
	| { ok: true; login: string; role: AdminRole; password: string | null; disabled: boolean }
	| { ok: false; error: string } {
	const login = normalizeLogin(input.login);
	if (!validLogin(login)) {
		return { ok: false, error: 'Use a login of letters, numbers, dots, or an email address.' };
	}
	if (options.envLogin && login === normalizeLogin(options.envLogin)) {
		return { ok: false, error: 'That login is the server superuser. It is not stored here.' };
	}
	if (input.role !== 'staff' && input.role !== 'superuser') {
		return { ok: false, error: 'Choose staff or superuser.' };
	}
	const password = input.password;
	if (options.creating && !password) return { ok: false, error: 'A new account needs a password.' };
	if (password && (password.length < 10 || password.length > 200)) {
		return { ok: false, error: 'Passwords need 10 to 200 characters.' };
	}
	if (options.self && input.disabled) {
		return { ok: false, error: 'You cannot disable the account you are signed in with.' };
	}
	if (options.self && input.role !== 'superuser') {
		return { ok: false, error: 'You cannot remove your own superuser role.' };
	}
	return {
		ok: true,
		login,
		role: input.role,
		password: password ? password : null,
		disabled: options.creating ? false : input.disabled
	};
}
