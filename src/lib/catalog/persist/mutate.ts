import type { Entry } from '../types';
import type { Sql } from './sql';

/** Insert or replace one entry. Picture bytes in entry_media are left in place. */
export async function saveEntryRecord(sql: Sql, entry: Entry): Promise<void> {
	await sql.query(
		`INSERT INTO entries (
			id, title, publication, year, award, category, subcategory, discipline, platform, topic,
			description, url, thumbnail, student, non_editorial, multi_winner, access, awards, citation,
			source, source_key
		) VALUES (
			$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,'admin',NULL
		)
		ON CONFLICT (id) DO UPDATE SET
			title = EXCLUDED.title,
			publication = EXCLUDED.publication,
			year = EXCLUDED.year,
			award = EXCLUDED.award,
			category = EXCLUDED.category,
			subcategory = EXCLUDED.subcategory,
			discipline = EXCLUDED.discipline,
			platform = EXCLUDED.platform,
			topic = EXCLUDED.topic,
			description = EXCLUDED.description,
			url = EXCLUDED.url,
			thumbnail = CASE WHEN EXCLUDED.thumbnail = '' THEN entries.thumbnail ELSE EXCLUDED.thumbnail END,
			student = EXCLUDED.student,
			non_editorial = EXCLUDED.non_editorial,
			multi_winner = EXCLUDED.multi_winner,
			access = EXCLUDED.access,
			awards = EXCLUDED.awards,
			citation = EXCLUDED.citation,
			source = COALESCE(entries.source, EXCLUDED.source),
			source_key = entries.source_key`,
		[
			entry.id,
			entry.title,
			entry.publication,
			entry.year,
			entry.award,
			entry.category,
			entry.subcategory,
			entry.discipline,
			entry.platform,
			entry.topic,
			entry.description,
			entry.links[0] ?? null,
			entry.thumbnail,
			entry.student ? 1 : 0,
			entry.nonEditorial ? 1 : 0,
			entry.multiWinner ? 1 : 0,
			entry.access,
			JSON.stringify(entry.awards),
			entry.citation
		]
	);

	await sql.query('DELETE FROM credits WHERE entry_id = $1', [entry.id]);
	for (const [index, credit] of entry.credits.entries()) {
		await sql.query(
			'INSERT INTO credits (entry_id, name, role, sort_order) VALUES ($1, $2, $3, $4)',
			[entry.id, credit.name, credit.role, index]
		);
	}

	await sql.query('DELETE FROM entry_images WHERE entry_id = $1', [entry.id]);
	for (const [index, url] of entry.images.entries()) {
		await sql.query('INSERT INTO entry_images (entry_id, url, sort_order) VALUES ($1, $2, $3)', [
			entry.id,
			url,
			index
		]);
	}

	const rows = await sql.query<{ source_key: string | null }>(
		'SELECT source_key FROM entries WHERE id = $1',
		[entry.id]
	);
	let sourceKey = rows[0]?.source_key ?? null;
	if (!sourceKey && entry.links.length > 1) {
		sourceKey = `admin:${entry.id}`;
		await sql.query('UPDATE entries SET source_key = $1 WHERE id = $2 AND source_key IS NULL', [
			sourceKey,
			entry.id
		]);
	}
	if (!sourceKey) return;
	await sql.query(`DELETE FROM source_assets WHERE source_key = $1 AND kind = 'url'`, [sourceKey]);
	for (const [index, locator] of entry.links.entries()) {
		await sql.query(
			`INSERT INTO source_assets (source_key, origin, sort_order, kind, label, locator)
			 VALUES ($1, 'admin', $2, 'url', 'Link', $3)`,
			[sourceKey, index, locator]
		);
	}
}

export async function deleteEntryRecord(sql: Sql, id: string): Promise<void> {
	await sql.query('DELETE FROM entry_images WHERE entry_id = $1', [id]);
	await sql.query('DELETE FROM entry_media WHERE entry_id = $1', [id]);
	await sql.query('DELETE FROM credits WHERE entry_id = $1', [id]);
	await sql.query('DELETE FROM entries WHERE id = $1', [id]);
}
