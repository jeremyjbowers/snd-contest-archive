import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createCsvCatalog } from '../catalog/adapters/csv';
import { createSqlCatalog } from '../catalog/adapters/sql-catalog';
import type { Entry } from '../catalog/types';
import { applySchema, type Sql } from '../catalog/persist/sql';

function sample(id: string, year = 2024): Entry {
	return {
		id,
		title: 'Night desk',
		publication: 'The Gazette',
		year,
		award: 'Gold',
		category: 'Feature design',
		subcategory: null,
		discipline: 'Infographics',
		platform: 'Print',
		topic: 'Elections',
		description: 'Entrant text',
		citation: 'Judges notes',
		links: ['https://example.com/a', 'https://example.com/b'],
		thumbnail: '/assets/a.jpg',
		images: ['/assets/a.jpg', '/assets/b.jpg'],
		credits: [{ name: 'Ada Lovelace', role: 'Designer' }],
		awards: ['Gold', "World's Best"],
		student: true,
		nonEditorial: false,
		multiWinner: true,
		access: 'public'
	};
}

test('the csv catalog saves and deletes an entry', async () => {
	const dir = await mkdtemp(join(tmpdir(), 'snd-admin-'));
	const file = join(dir, 'entries.csv');
	await writeFile(
		file,
		'id,title,publication,year,award,category,subcategory,discipline,platform,topic,description,url,thumbnail,images,credits,student,non_editorial,multi_winner,access\n'
	);
	try {
		const catalog = createCsvCatalog(file);
		await catalog.saveEntry(sample('af-1', 2019));
		const again = createCsvCatalog(file);
		const saved = await again.getEntry('af-1');
		assert.equal(saved?.citation, 'Judges notes');
		assert.deepEqual(saved?.links, ['https://example.com/a', 'https://example.com/b']);
		assert.equal(saved?.credits[0]?.name, 'Ada Lovelace');
		assert.equal((await again.browse()).length, 1);
		await again.deleteEntry('af-1');
		assert.equal(await createCsvCatalog(file).getEntry('af-1'), null);
		const text = await readFile(file, 'utf8');
		assert.equal(text.includes('af-1'), false);
	} finally {
		await rm(dir, { recursive: true, force: true });
	}
});

test('saving an entry keeps stored pictures and older years stay in the admin', async () => {
	const db = new PGlite();
	const sql = pgliteSql(db);
	const schema = await readFile(new URL('../../../data/postgres.sql', import.meta.url), 'utf8');
	await applySchema(sql, schema);
	const catalog = createSqlCatalog(sql);
	await catalog.saveEntry(sample('af-old', 2019));
	await sql.query(
		`INSERT INTO entry_media (entry_id, sort_order, media_type, bytes) VALUES ('af-old', 0, 'image/jpeg', '\\xFFD8')`
	);
	const edited = sample('af-old', 2019);
	edited.title = 'Morning desk';
	edited.images = ['/assets/c.jpg'];
	edited.thumbnail = '/assets/c.jpg';
	await catalog.saveEntry(edited);
	const media = await sql.query<{ n: string }>('SELECT count(*)::text AS n FROM entry_media');
	assert.equal(media[0]?.n, '1');
	const saved = await catalog.getEntry('af-old');
	assert.equal(saved?.title, 'Morning desk');
	assert.deepEqual(saved?.images, ['/assets/c.jpg']);
	assert.deepEqual(saved?.links, ['https://example.com/a', 'https://example.com/b']);
	assert.equal((await catalog.listEntries()).length, 0);
	assert.equal((await catalog.browse()).length, 1);
	await catalog.deleteEntry('af-old');
	const gone = await sql.query<{ n: string }>('SELECT count(*)::text AS n FROM entry_media');
	assert.equal(gone[0]?.n, '0');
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
