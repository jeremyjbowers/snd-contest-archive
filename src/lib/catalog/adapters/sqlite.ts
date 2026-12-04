import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { buildFacets, filterEntries, toSummary } from '../filter';
import { deleteEntryRecord, saveEntryRecord } from '../persist/mutate';
import type { Sql } from '../persist/sql';
import { entryFromRow } from '../rows';
import type { Catalog, Credit, Entry, EntryQuery } from '../types';

/**
 * Reads the same schema as `data/schema.sql`.
 *
 * Create a file with:
 *   sqlite3 data/archive.db < data/schema.sql
 * then load rows however you like. Until that file exists, the CSV adapter is
 * the working mock.
 */
export function createSqliteCatalog(relativePath: string): Catalog {
	const filePath = resolve(process.cwd(), relativePath);
	if (!existsSync(filePath)) {
		throw new Error(
			`SQLite catalog not found at ${filePath}. Create it from data/schema.sql or set CATALOG_URL=csv:data/entries.csv`
		);
	}

	const db = new DatabaseSync(filePath);

	function allEntries() {
		return (db.prepare(`SELECT * FROM entries`).all() as Record<string, unknown>[]).map((row) =>
			hydrate(db, row)
		);
	}

	return {
		async listEntries(query: Partial<EntryQuery> = {}) {
			return filterEntries(allEntries(), query).map(toSummary);
		},
		async browse(query: Partial<EntryQuery> = {}) {
			return filterEntries(allEntries(), query).map(toSummary);
		},
		async saveEntry(entry: Entry) {
			await saveEntryRecord(sqliteSql(db), entry);
		},
		async deleteEntry(id: string) {
			await deleteEntryRecord(sqliteSql(db), id);
		},
		async getEntry(id: string) {
			const row = db.prepare(`SELECT * FROM entries WHERE id = ?`).get(id) as
				Record<string, unknown> | undefined;
			return row ? hydrate(db, row) : null;
		},
		async getFacets() {
			return buildFacets(allEntries());
		}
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

function hydrate(db: DatabaseSync, row: Record<string, unknown>): Entry {
	const id = String(row.id);
	const images = db
		.prepare(`SELECT url FROM entry_images WHERE entry_id = ? ORDER BY sort_order`)
		.all(id) as Array<{ url: string }>;
	const credits = db
		.prepare(`SELECT name, role FROM credits WHERE entry_id = ? ORDER BY sort_order`)
		.all(id) as Credit[];

	const links = row.source_key
		? (db
				.prepare(
					`SELECT locator FROM source_assets
					 WHERE source_key = ? AND kind = 'url' AND locator NOT LIKE '/media/%'
					 ORDER BY sort_order`
				)
				.all(String(row.source_key)) as Array<{ locator: string }>)
		: [];
	return entryFromRow(
		row,
		images.map((image) => image.url),
		credits,
		links.map((link) => link.locator)
	);
}
