import { readFileSync } from 'node:fs';
import {
	competitionFromOrigin,
	loadCorrectedSheet,
	planEntryCorrection,
	type StoredEntryClass
} from '../src/lib/catalog/category-sheet.ts';
import { pgSql } from '../src/lib/catalog/persist/pg.ts';

/**
 * Write the corrected 2020–2025 category columns onto entries.
 *
 *   npx tsx scripts/apply-corrected-categories.ts
 *   npx tsx scripts/apply-corrected-categories.ts --apply
 *   npx tsx scripts/apply-corrected-categories.ts --sources /tmp/sources.json --stage
 *
 * `--stage` stores original class labels (no contact fields, no titles) so
 * `--apply` can match the sheet. The public year window is unchanged.
 */

const apply = process.argv.includes('--apply');
const stage = process.argv.includes('--stage');
const sourcesFlag = process.argv.indexOf('--sources');
const sourcesPath = sourcesFlag >= 0 ? process.argv[sourcesFlag + 1] : '';
const url = process.env.CATALOG_URL || process.env.DATABASE_URL;
if (!url || !/^postgres(ql)?:\/\//.test(url)) {
	throw new Error('Set CATALOG_URL or DATABASE_URL to a postgres:// connection string.');
}

type SourceRow = {
	id: string;
	parent?: string;
	category?: string;
	platformDetail?: string;
	competition?: string;
};

const sheet = loadCorrectedSheet();
const sql = pgSql(url);

if (sourcesPath) {
	const sources = JSON.parse(readFileSync(sourcesPath, 'utf8')) as SourceRow[];
	console.log(JSON.stringify({ sources: sources.length, stage, apply }));
	if (!stage && !apply) {
		console.log('Dry run. Pass --stage to store source labels.');
	} else if (stage || apply) {
		await sql.exec('BEGIN');
		try {
			for (const source of sources) {
				await sql.query(
					`UPDATE entries
					 SET source_parent_category = $2,
					     source_category = $3,
					     source_platform = $4,
					     competition = COALESCE($5, competition)
					 WHERE id = $1 AND year BETWEEN 2020 AND 2025`,
					[
						source.id,
						source.parent ?? null,
						source.category ?? null,
						source.platformDetail ?? null,
						source.competition ?? null
					]
				);
			}
			await sql.exec('COMMIT');
		} catch (error) {
			await sql.exec('ROLLBACK');
			throw error;
		}
		console.log(`Stored source labels for ${sources.length} entries.`);
	}
}

type Row = {
	id: string;
	year: number;
	category: string;
	subcategory: string | null;
	discipline: string;
	platform: string;
	topic: string | null;
	competition: string | null;
	source_parent_category: string | null;
	source_category: string | null;
	source_platform: string | null;
	origin: string | null;
};

const entries = await sql.query<Row>(
	`SELECT e.id, e.year, e.category, e.subcategory, e.discipline, e.platform, e.topic,
	        e.competition, e.source_parent_category, e.source_category, e.source_platform,
	        s.origin
	 FROM entries e
	 LEFT JOIN source_submissions s ON s.source_key = e.source_key
	 WHERE e.year BETWEEN 2020 AND 2025`
);

const byYear = new Map<number, { entries: number; matched: number; unmatched: number }>();
const writes: { id: string; patch: NonNullable<ReturnType<typeof planEntryCorrection>> }[] = [];

for (const entry of entries) {
	const tally = byYear.get(entry.year) ?? { entries: 0, matched: 0, unmatched: 0 };
	tally.entries += 1;
	const stored: StoredEntryClass = {
		year: entry.year,
		category: entry.category,
		subcategory: entry.subcategory,
		discipline: entry.discipline,
		platform: entry.platform,
		competition: entry.competition || competitionFromOrigin(entry.origin, entry.year),
		sourceParent: entry.source_parent_category,
		sourceCategory: entry.source_category,
		sourcePlatform: entry.source_platform
	};
	const patch = planEntryCorrection(sheet, stored);
	if (!patch) tally.unmatched += 1;
	else {
		tally.matched += 1;
		writes.push({ id: entry.id, patch });
	}
	byYear.set(entry.year, tally);
}

const summary = {
	sheetRows: sheet.length,
	entries: entries.length,
	matched: writes.length,
	unmatched: entries.length - writes.length,
	apply,
	years: Object.fromEntries([...byYear.entries()].sort((a, b) => a[0] - b[0]))
};
console.log(JSON.stringify(summary, null, 2));

if (!apply) {
	console.log('Dry run. Pass --apply to write category columns for 2020–2025.');
	process.exit(0);
}

await sql.exec('BEGIN');
try {
	for (const write of writes) {
		const patch = write.patch;
		await sql.query(
			`UPDATE entries
			 SET category = $2,
			     category_short_display = $3,
			     subcategory = $4,
			     design_discipline = $5,
			     platform = $6,
			     topic = $7,
			     topic_display = $8,
			     competition = $9,
			     discipline = $10,
			     source_parent_category = $11,
			     source_category = $12,
			     source_platform = $13
			 WHERE id = $1 AND year BETWEEN 2020 AND 2025`,
			[
				write.id,
				patch.sheetCategory,
				patch.categoryShortDisplay,
				patch.subcategory,
				patch.designDiscipline,
				patch.sheetPlatform,
				patch.sheetTopic,
				patch.topicDisplay,
				patch.competition,
				patch.discipline,
				patch.sourceParent,
				patch.sourceCategory,
				patch.sourcePlatform
			]
		);
	}
	await sql.exec('COMMIT');
} catch (error) {
	await sql.exec('ROLLBACK');
	throw error;
}
console.log(`Updated ${writes.length} entries.`);
