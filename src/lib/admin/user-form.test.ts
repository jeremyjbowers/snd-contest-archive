import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateUser } from './user-form';

const base = { login: 'bea@snd.org', role: 'staff', password: 'long-enough', disabled: false };

test('a new account needs a password and cannot reuse the server superuser', () => {
	const created = validateUser(base, { creating: true, envLogin: 'ada', self: false });
	assert.equal(created.ok, true);
	if (created.ok) assert.equal(created.role, 'staff');
	assert.equal(
		validateUser({ ...base, password: '' }, { creating: true, envLogin: 'ada', self: false }).ok,
		false
	);
	assert.equal(
		validateUser({ ...base, login: 'Ada' }, { creating: true, envLogin: 'ada', self: false }).ok,
		false
	);
});

test('a superuser cannot demote or disable the login they are using', () => {
	assert.equal(
		validateUser(
			{ ...base, role: 'staff', password: '' },
			{ creating: false, envLogin: 'ada', self: true }
		).ok,
		false
	);
	assert.equal(
		validateUser(
			{ ...base, role: 'superuser', disabled: true, password: '' },
			{ creating: false, envLogin: 'ada', self: true }
		).ok,
		false
	);
	const kept = validateUser(
		{ ...base, role: 'superuser', password: '' },
		{ creating: false, envLogin: 'ada', self: true }
	);
	assert.equal(kept.ok, true);
	if (kept.ok) assert.equal(kept.password, null);
});
