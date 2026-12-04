import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { AccountStore } from './account-store';

const scryptAsync = promisify(scrypt);

/** Local admin session. This is not the MembershipWorks SFSF cookie. */
export const ADMIN_COOKIE = 'snd_admin';

const MAX_AGE_MS = 12 * 60 * 60 * 1000;
const LOGIN = /^[a-z0-9][a-z0-9._@+-]{0,79}$/;

export type AdminRole = 'staff' | 'superuser';

export type AdminSession = {
	login: string;
	role: AdminRole;
};

export function normalizeLogin(value: string): string {
	return value.trim().toLowerCase();
}

export function validLogin(login: string): boolean {
	return LOGIN.test(login);
}

/** The bootstrap superuser from SUPERUSER_LOGIN and SUPERUSER_PASS. */
export function superuserConfigured(
	login: string | undefined,
	password: string | undefined
): boolean {
	return (
		validLogin(normalizeLogin(login ?? '')) &&
		Boolean(password && password.length >= 10 && password.length <= 200)
	);
}

export function passwordMatches(input: string, expected: string): boolean {
	const given = Buffer.from(input);
	const stored = Buffer.from(expected);
	if (given.length !== stored.length) {
		timingSafeEqual(stored, stored);
		return false;
	}
	return timingSafeEqual(given, stored);
}

export async function hashPassword(password: string): Promise<string> {
	const salt = randomBytes(16).toString('base64url');
	const hash = (await scryptAsync(password, salt, 32)) as Buffer;
	return `scrypt$${salt}$${hash.toString('base64url')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
	const [kind, salt, hash] = stored.split('$');
	if (kind !== 'scrypt' || !salt || !hash) return false;
	const got = (await scryptAsync(password, salt, 32)) as Buffer;
	const wanted = Buffer.from(hash, 'base64url');
	if (got.length !== wanted.length) return false;
	return timingSafeEqual(got, wanted);
}

/** Changes when the password changes, so an old cookie stops working. */
export function passwordGeneration(material: string): string {
	return createHash('sha256').update(material).digest('hex').slice(0, 16);
}

export function signAdmin(
	login: string,
	generation: string,
	secret: string,
	now = Date.now()
): string {
	const exp = String(now + MAX_AGE_MS);
	const body = `${login}|${generation}|${exp}`;
	const sig = createHmac('sha256', secret).update(body).digest('base64url');
	return `${body}|${sig}`;
}

export function readAdminToken(
	token: string | undefined,
	secret: string | undefined,
	now = Date.now()
): { login: string; generation: string } | null {
	if (!token || !secret) return null;
	const parts = token.split('|');
	if (parts.length !== 4) return null;
	const [login, generation, expRaw, sig] = parts;
	if (!login || !generation || !expRaw || !sig || !validLogin(login)) return null;
	const expected = createHmac('sha256', secret)
		.update(`${login}|${generation}|${expRaw}`)
		.digest('base64url');
	const given = Buffer.from(sig);
	const wanted = Buffer.from(expected);
	if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return null;
	const exp = Number(expRaw);
	if (!Number.isFinite(exp) || exp <= now) return null;
	return { login, generation };
}

export function isAdminPath(pathname: string): boolean {
	return pathname === '/admin' || pathname.startsWith('/admin/');
}

export function isUserAdminPath(pathname: string): boolean {
	return pathname === '/admin/users' || pathname.startsWith('/admin/users/');
}

/** Stay inside the admin after sign-in. */
export function adminNext(value: string | null | undefined): string {
	if (!value || !value.startsWith('/admin') || value.startsWith('//')) return '/admin/entries';
	if (value === '/admin/login' || value.startsWith('/admin/login?')) return '/admin/entries';
	return value;
}

export async function authenticate(input: {
	login: string;
	password: string;
	envLogin: string | undefined;
	envPass: string | undefined;
	store: AccountStore;
}): Promise<(AdminSession & { generation: string }) | null> {
	const secret = input.envPass;
	if (!superuserConfigured(input.envLogin, secret) || !secret) return null;
	const login = normalizeLogin(input.login);
	if (!validLogin(login)) return null;
	const envLogin = normalizeLogin(input.envLogin ?? '');
	if (login === envLogin && passwordMatches(input.password, secret)) {
		return { login, role: 'superuser', generation: passwordGeneration(secret) };
	}
	const account = await input.store.get(login);
	if (!account || account.disabled) return null;
	if (!(await verifyPassword(input.password, account.passwordHash))) return null;
	return {
		login: account.login,
		role: account.role,
		generation: passwordGeneration(account.passwordHash)
	};
}

/** Open the account store only when the cookie is not the env superuser. */
export async function sessionFromCookie(
	token: string | undefined,
	secret: string | undefined,
	envLoginRaw: string | undefined,
	openStore: () => Promise<AccountStore>,
	now = Date.now()
): Promise<AdminSession | null> {
	const parsed = readAdminToken(token, secret, now);
	if (!parsed || !secret || !superuserConfigured(envLoginRaw, secret)) return null;
	const envLogin = normalizeLogin(envLoginRaw ?? '');
	if (parsed.login === envLogin && parsed.generation === passwordGeneration(secret)) {
		return { login: envLogin, role: 'superuser' };
	}
	const account = await (await openStore()).get(parsed.login);
	if (!account || account.disabled) return null;
	if (parsed.generation !== passwordGeneration(account.passwordHash)) return null;
	return { login: account.login, role: account.role };
}
