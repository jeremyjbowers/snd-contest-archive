import { readFileSync } from 'node:fs';
import { parseCsv } from '../src/lib/catalog/parse-csv.ts';
import { REQUIRED_SHEET_COLUMNS } from '../src/lib/catalog/category-sheet.ts';
import type { RemappedCategory } from '../src/lib/catalog/remap-categories.ts';

/**
 * The corrected sheet in data/category-remap-2020-2025.csv is the source of
 * truth. This checks that file. It does not rewrite Sara's labels.
 *
 *   npx tsx scripts/remap-categories.ts
 */

const outputPath = 'data/category-remap-2020-2025.csv';
const rows = parseCsv(readFileSync(outputPath, 'utf8').replace(/^\uFEFF/, ''));

const columns = REQUIRED_SHEET_COLUMNS;
const years = new Set(rows.map((row) => row.year));
const competitions = new Set(rows.map((row) => row.competition));
for (const column of columns) {
	if (!rows.every((row) => column in row)) {
		throw new Error(`${outputPath} is missing ${column}`);
	}
}
const expectedYears = ['2020', '2021', '2022', '2023', '2024', '2025'];
for (const year of expectedYears) {
	if (!years.has(year)) throw new Error(`${outputPath} has no ${year} rows`);
}
console.log(
	JSON.stringify(
		{
			rows: rows.length,
			years: [...years].sort(),
			competitions: [...competitions].sort(),
			columns: columns as unknown as (keyof RemappedCategory)[]
		},
		null,
		2
	)
);
