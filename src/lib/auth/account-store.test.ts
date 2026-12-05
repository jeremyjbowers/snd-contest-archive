import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createJsonAccountStore, createSqlAccountStore } from './account-store';
import type { Sql } from '../catalog/persist/sql';

test('json and postgres account stores keep staff and superusers', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'snd-users-'));
	try {
		const json = createJsonAccountStore(join(dir, 'archive-users.json'));
		await json.save({ login: 'bea', passwordHash: 'hash', role: 'staff', disabled: false });
		await json.save({ login: 'cy', passwordHash: 'hash-2', role: 'superuser', disabled: true });
		assert.equal((await json.list()).length, 2);
		assert.equal((await json.get('cy'))?.disabled, true);
		await json.delete('bea');
		assert.equal(await json.get('bea'), null);

		const sqlStore = createSqlAccountStore(pgliteSql(new PGlite()));
		await sqlStore.save({ login: 'bea', passwordHash: 'hash', role: 'staff', disabled: false });
		const saved = await sqlStore.get('bea');
		assert.equal(saved?.role, 'staff');
		assert.equal(saved?.disabled, false);
		await sqlStore.save({ login: 'bea', passwordHash: 'next', role: 'superuser', disabled: true });
		assert.equal((await sqlStore.get('bea'))?.role, 'superuser');
		assert.equal((await sqlStore.get('bea'))?.disabled, true);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

function pgliteSql(db: PGlite): Sql {
	return {
		async query<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
			const result = await db.query(text, params as never[]);
			return result.rows as T[];
		},
		async exec(text) {
			await db.exec(text);
		}
	};
}
