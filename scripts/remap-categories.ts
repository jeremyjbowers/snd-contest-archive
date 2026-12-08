import { readFileSync, writeFileSync } from 'node:fs';
import { parseCsv } from '../src/lib/catalog/parse-csv.ts';
import {
	remapCategoryRow,
	type CategorySheetRow,
	type RemappedCategory
} from '../src/lib/catalog/remap-categories.ts';

/**
 * Write the checkable category remap for data/snd-category-mapping.csv.
 *
 *   npx tsx scripts/remap-categories.ts
 */

const sourcePath = 'data/snd-category-mapping.csv';
const outputPath = 'data/category-remap-2020-2025.csv';
const rows = parseCsv(readFileSync(sourcePath, 'utf8').replace(/^\uFEFF/, ''))
	.filter((row) => row.parent_category.trim() || row.category.trim())
	.map((row) => remapCategoryRow(row as CategorySheetRow));

const columns: (keyof RemappedCategory)[] = [
	'year',
	'competition',
	'category',
	'category_short_display',
	'subcategory',
	'design_discipline',
	'platform',
	'topic',
	'topic_display',
	'source_parent_category',
	'source_category',
	'source_discipline',
	'source_platform',
	'source_unit',
	'source_topic'
];

const lines = [columns.join(',')];
for (const row of rows) {
	lines.push(columns.map((column) => csvField(row[column])).join(','));
}
writeFileSync(outputPath, `${lines.join('\n')}\n`);
console.log(`Wrote ${rows.length} rows to ${outputPath}`);

function csvField(value: string): string {
	if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
	return value;
}
