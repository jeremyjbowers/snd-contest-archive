import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AccountStore, StoredAccount } from './account-store';
import {
	ADMIN_COOKIE,
	adminNext,
	authenticate,
	hashPassword,
	passwordMatches,
	readAdminToken,
	sessionFromCookie,
	signAdmin,
	superuserConfigured,
	verifyPassword
} from './admins';

const SECRET = 'local-admin-secret';

function memory(accounts: StoredAccount[] = []): AccountStore {
	return {
		async list() {
			return accounts;
		},
		async get(login) {
			return accounts.find((account) => account.login === login) ?? null;
		},
		async save(account) {
			const index = accounts.findIndex((row) => row.login === account.login);
			if (index === -1) accounts.push(account);
			else accounts[index] = account;
		},
		async delete(login) {
			const index = accounts.findIndex((row) => row.login === login);
			if (index !== -1) accounts.splice(index, 1);
		}
	};
}

test('the server superuser is one login and password', () => {
	assert.equal(superuserConfigured('Ada', SECRET), true);
	assert.equal(superuserConfigured('', SECRET), false);
	assert.equal(superuserConfigured('ada', 'short'), false);
	assert.equal(passwordMatches(SECRET, SECRET), true);
	assert.equal(passwordMatches('nope', SECRET), false);
	assert.equal(ADMIN_COOKIE, 'snd_admin');
});

test('the env superuser signs in without a stored account', async () => {
	const opened = await authenticate({
		login: ' Ada ',
		password: SECRET,
		envLogin: 'ada',
		envPass: SECRET,
		store: memory()
	});
	assert.equal(opened?.role, 'superuser');
	assert.equal(opened?.login, 'ada');
	const token = signAdmin(opened!.login, opened!.generation, SECRET, 1_000);
	const session = await sessionFromCookie(
		token,
		SECRET,
		'ada',
		async () => {
			throw new Error('the env superuser does not need the account store');
		},
		1_000
	);
	assert.deepEqual(session, { login: 'ada', role: 'superuser' });
	assert.equal(
		await sessionFromCookie(token, 'other-secret', 'ada', async () => memory(), 1_000),
		null
	);
});

test('a stored staff login is not a superuser, and a new password ends the session', async () => {
	const passwordHash = await hashPassword('staff-secret');
	assert.equal(await verifyPassword('staff-secret', passwordHash), true);
	assert.equal(await verifyPassword('nope', passwordHash), false);
	const store = memory([{ login: 'bea@snd.org', passwordHash, role: 'staff', disabled: false }]);
	const opened = await authenticate({
		login: 'Bea@SND.org',
		password: 'staff-secret',
		envLogin: 'ada',
		envPass: SECRET,
		store
	});
	assert.equal(opened?.role, 'staff');
	const token = signAdmin(opened!.login, opened!.generation, SECRET, 1_000);
	assert.deepEqual(await sessionFromCookie(token, SECRET, 'ada', async () => store, 1_000), {
		login: 'bea@snd.org',
		role: 'staff'
	});
	const current = await store.get('bea@snd.org');
	assert.ok(current);
	await store.save({ ...current, passwordHash: await hashPassword('changed-pass') });
	assert.equal(await sessionFromCookie(token, SECRET, 'ada', async () => store, 1_000), null);
	assert.equal(
		await authenticate({
			login: 'bea@snd.org',
			password: 'staff-secret',
			envLogin: 'ada',
			envPass: SECRET,
			store: memory([{ login: 'bea@snd.org', passwordHash, role: 'staff', disabled: true }])
		}),
		null
	);
	assert.equal(readAdminToken(token, SECRET, 1_000 + 12 * 60 * 60 * 1000), null);
});

test('sign-in stays on the admin', () => {
	assert.equal(adminNext('/admin/entries/af-1'), '/admin/entries/af-1');
	assert.equal(adminNext('https://evil.example'), '/admin/entries');
	assert.equal(adminNext('//evil.example'), '/admin/entries');
	assert.equal(adminNext('/admin/login'), '/admin/entries');
});
