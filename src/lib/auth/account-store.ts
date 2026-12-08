import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pgSql } from '$lib/catalog/persist/pg';
import type { Sql } from '$lib/catalog/persist/sql';
import type { AdminRole } from './admins';

export type StoredAccount = {
	login: string;
	passwordHash: string;
	role: AdminRole;
	disabled: boolean;
};

export interface AccountStore {
	list(): Promise<StoredAccount[]>;
	get(login: string): Promise<StoredAccount | null>;
	save(account: StoredAccount): Promise<void>;
	delete(login: string): Promise<void>;
}

const TABLE = `CREATE TABLE IF NOT EXISTS archive_users (
	login TEXT PRIMARY KEY,
	password_hash TEXT NOT NULL,
	role TEXT NOT NULL,
	disabled INTEGER NOT NULL DEFAULT 0
)`;

export function createSqlAccountStore(sql: Sql): AccountStore {
	let ready: Promise<void> | null = null;
	const ensure = () => (ready ??= sql.exec(TABLE));
	return {
		async list() {
			await ensure();
			const rows = await sql.query(
				'SELECT login, password_hash, role, disabled FROM archive_users ORDER BY login'
			);
			return rows.map(accountFromRow);
		},
		async get(login) {
			await ensure();
			const rows = await sql.query(
				'SELECT login, password_hash, role, disabled FROM archive_users WHERE login = $1',
				[login]
			);
			return rows[0] ? accountFromRow(rows[0]) : null;
		},
		async save(account) {
			await ensure();
			await sql.query(
				`INSERT INTO archive_users (login, password_hash, role, disabled)
				 VALUES ($1, $2, $3, $4)
				 ON CONFLICT (login) DO UPDATE SET
					password_hash = EXCLUDED.password_hash,
					role = EXCLUDED.role,
					disabled = EXCLUDED.disabled`,
				[account.login, account.passwordHash, account.role, account.disabled ? 1 : 0]
			);
		},
		async delete(login) {
			await ensure();
			await sql.query('DELETE FROM archive_users WHERE login = $1', [login]);
		}
	};
}

export function createJsonAccountStore(file: string): AccountStore {
	let chain = Promise.resolve();
	const lock = <T>(run: () => Promise<T>) => {
		const next = chain.then(run, run);
		chain = next.then(
			() => undefined,
			() => undefined
		);
		return next;
	};
	return {
		list: () => lock(readJson),
		get: (login) =>
			lock(async () => (await readJson()).find((account) => account.login === login) ?? null),
		save: (account) =>
			lock(async () => {
				const accounts = (await readJson()).filter((row) => row.login !== account.login);
				accounts.push(account);
				accounts.sort((a, b) => a.login.localeCompare(b.login));
				await writeJson(accounts);
			}),
		delete: (login) =>
			lock(async () => {
				await writeJson((await readJson()).filter((account) => account.login !== login));
			})
	};

	async function readJson(): Promise<StoredAccount[]> {
		try {
			const parsed = JSON.parse(await readFile(file, 'utf8')) as unknown;
			if (!Array.isArray(parsed)) return [];
			return parsed.map(accountFromRow);
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
			throw error;
		}
	}

	async function writeJson(accounts: StoredAccount[]) {
		await mkdir(dirname(file), { recursive: true });
		const temp = `${file}.${randomBytes(4).toString('hex')}.tmp`;
		await writeFile(
			temp,
			JSON.stringify(
				accounts.map((account) => ({
					login: account.login,
					passwordHash: account.passwordHash,
					role: account.role,
					disabled: account.disabled
				}))
			)
		);
		await rename(temp, file);
	}
}

let cached: { url: string; store: AccountStore } | null = null;

/** Accounts live in Postgres or SQLite with the catalog, or beside a CSV mock. */
export async function getAccountStore(): Promise<AccountStore> {
	const { env } = await import('$env/dynamic/private');
	const url = env.CATALOG_URL ?? 'csv:data/entries.csv';
	if (cached?.url === url) return cached.store;
	const store = await openAccountStore(url);
	cached = { url, store };
	return store;
}

export async function openAccountStore(url: string): Promise<AccountStore> {
	if (url.startsWith('postgres://') || url.startsWith('postgresql://')) {
		return createSqlAccountStore(pgSql(url));
	}
	if (url.startsWith('sqlite:')) {
		const file = resolve(process.cwd(), url.slice('sqlite:'.length));
		return createSqlAccountStore(sqliteSql(new DatabaseSync(file)));
	}
	if (url.startsWith('csv:')) {
		const csv = resolve(process.cwd(), url.slice('csv:'.length));
		return createJsonAccountStore(join(dirname(csv), 'archive-users.json'));
	}
	throw new Error(`Unknown CATALOG_URL "${url}".`);
}

function accountFromRow(row: Record<string, unknown>): StoredAccount {
	const role = row.role === 'superuser' || row.role === 'staff' ? row.role : 'staff';
	return {
		login: String(row.login ?? ''),
		passwordHash: String(row.passwordHash ?? row.password_hash ?? ''),
		role,
		disabled: row.disabled === true || Number(row.disabled) === 1
	};
}

function sqliteSql(db: DatabaseSync): Sql {
	return {
		async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
			const text = sql.replace(/\$\d+/g, '?');
			const statement = db.prepare(text);
			if (text.trim().slice(0, 6).toUpperCase() === 'SELECT') {
				return statement.all(...(params as never[])) as T[];
			}
			statement.run(...(params as never[]));
			return [];
		},
		async exec(sql: string) {
			db.exec(sql);
		}
	};
}
