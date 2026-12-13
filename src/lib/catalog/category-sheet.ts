import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCsv } from './parse-csv';
import type { RemappedCategory } from './remap-categories';

/**
 * The corrected 2020–2025 category sheet is the source of truth for the
 * labels the database stores. `scripts/remap-categories.ts` no longer invents
 * those labels.
 */
export const CATEGORY_SHEET_PATH = 'data/category-remap-2020-2025.csv';

export const REQUIRED_SHEET_COLUMNS = [
	'year',
	'competition',
	'category',
	'category_short_display',
	'subcategory',
	'design_discipline',
	'platform',
	'topic',
	'topic_display'
] as const;

const DISCIPLINE_LABEL: Record<string, string> = {
	page_design: 'News design',
	infographics: 'Infographics',
	art_direction: 'Art direction',
	illustration: 'Illustration & animation',
	illustrated_reporting: 'Illustration & animation',
	video: 'Video',
	use_of_video: 'Video',
	product: 'Product design',
	branding: 'Product design',
	use_of_photo: 'Use of photo',
	use_of_audio: 'Use of audio',
	social: 'Social',
	typography: 'Typography',
	experimental: 'Experimental',
	beyond_newsroom: 'Beyond the newsroom',
	visual_editing: 'Visual editing'
};

const PLATFORM_LABEL: Record<string, string> = {
	digital: 'Digital',
	print: 'Print',
	print_newspaper: 'Print',
	print_magazine: 'Print',
	social: 'Social',
	multiplatform: 'Multiplatform',
	other: 'Other'
};

const PUBLIC_PLATFORMS = new Set(['Print', 'Digital', 'Social', 'Multiplatform', 'Other']);

export type SheetQuery = {
	year: number | string | null;
	competition?: string | null;
	parent?: string | null;
	category?: string | null;
	subcategory?: string | null;
	platformDetail?: string | null;
};

/** Columns the loader writes when a sheet row matches a source class. */
export type SheetPatch = {
	/** Short label the public entry shows. */
	category: string;
	sheetCategory: string;
	subcategory: string | null;
	discipline: string;
	/** Canonical Print / Digital / Social / Multiplatform / Other. */
	platform: string;
	/** Human topic label. */
	topic: string | null;
	competition: string;
	categoryShortDisplay: string;
	designDiscipline: string | null;
	topicDisplay: string | null;
	/** Sheet platform token (`print_newspaper`, `digital`, …). */
	sheetPlatform: string;
	sheetTopic: string | null;
	sourceParent: string;
	sourceCategory: string;
	sourcePlatform: string;
};

let cached: RemappedCategory[] | null = null;

export function loadCorrectedSheet(text?: string): RemappedCategory[] {
	if (text == null && cached) return cached;
	const csv = (text ?? readFileSync(resolve(process.cwd(), CATEGORY_SHEET_PATH), 'utf8')).replace(
		/^\uFEFF/,
		''
	);
	const rows = parseCsv(csv).map(asRemapped);
	if (text == null) cached = rows;
	return rows;
}

export function competitionFor(input: {
	year: number | null;
	tableName?: string | null;
	baseName?: string | null;
	platformDefault?: string | null;
}): string | null {
	if (input.year != null && input.year >= 2024) return 'SND integrated';
	const blob = `${input.tableName ?? ''} ${input.baseName ?? ''}`;
	if (/print/i.test(blob) || input.platformDefault === 'Print') return 'SND print';
	if (/digital|archive/i.test(blob) || input.platformDefault === 'Digital') return 'SND digital';
	return null;
}

export function competitionFromOrigin(origin: string | null, year: number): string | null {
	return competitionFor({
		year,
		tableName: origin,
		platformDefault: null
	});
}

/**
 * Find the one corrected class for a source row.
 * Returns null when nothing matches, or when two classes still disagree.
 */
export function lookupCorrectedCategory(
	rows: RemappedCategory[],
	query: SheetQuery
): RemappedCategory | null {
	if (query.year == null || query.year === '') return null;
	const pool = rows.filter(
		(row) => row.year === String(query.year).trim() && competitionOk(row, query.competition)
	);
	const parent = clean(query.parent);
	const category = clean(query.category);
	const subcategory = clean(query.subcategory);
	const detail = clean(query.platformDetail);

	const attempts: RemappedCategory[][] = [];
	if (parent && category) attempts.push(pool.filter((row) => exactPair(row, parent, category)));
	if (category && subcategory)
		attempts.push(pool.filter((row) => exactPair(row, category, subcategory)));
	if (category && detail) attempts.push(pool.filter((row) => formatPair(row, category, detail)));
	if (parent && detail) attempts.push(pool.filter((row) => formatPair(row, parent, detail)));
	if (parent && subcategory)
		attempts.push(pool.filter((row) => exactPair(row, parent, subcategory)));

	for (const hits of attempts) {
		const chosen = onlyOne(hits);
		if (chosen) return chosen;
	}

	// A coded source category names one sheet row. A blank or wrong parent still uses it.
	if (category) {
		const bySourceCategory = onlyOne(pool.filter((row) => same(row.source_category, category)));
		if (bySourceCategory) return bySourceCategory;
	}

	return laPresseRow(pool, parent, category, detail);
}

/**
 * Match a class that is already stored as category + subcategory.
 * Used when the original coded columns were not kept on the entry.
 */
export function lookupStoredClass(
	rows: RemappedCategory[],
	query: {
		year: number | string;
		competition?: string | null;
		category: string;
		subcategory: string | null;
	}
): RemappedCategory | null {
	const category = clean(query.category);
	const subcategory = clean(query.subcategory);
	if (!category) return null;
	if (!subcategory && category.includes(':')) {
		const colon = query.category.indexOf(':');
		const left = query.category.slice(0, colon);
		const right = query.category.slice(colon + 1);
		return lookupStoredClass(rows, {
			...query,
			category: left,
			subcategory: right
		});
	}
	const pool = rows.filter(
		(row) => row.year === String(query.year) && competitionOk(row, query.competition)
	);
	if (subcategory) {
		const exact = pool.filter(
			(row) => categoryFits(row, category) && same(row.subcategory, subcategory)
		);
		const chosen = onlyOne(exact);
		if (chosen) return chosen;
		const prefixed = pool.filter(
			(row) =>
				categoryFits(row, category) &&
				(same(row.subcategory, subcategory) || subcategoryStarts(row.subcategory, subcategory))
		);
		const loose = onlyOne(prefixed);
		if (loose) return loose;
	}
	return null;
}

function categoryFits(row: RemappedCategory, category: string): boolean {
	if (same(row.category, category) || same(row.category_short_display, category)) return true;
	if (
		same(category, 'Format') &&
		(same(row.category_short_display, 'Multimedia Elements') ||
			same(row.category_short_display, 'Page Elements'))
	)
		return true;
	if (same(category, 'Product') && same(row.category_short_display, 'Product Design')) return true;
	if (same(category, 'Design') && same(row.category_short_display, 'Page Design')) return true;
	return false;
}

export function correctedClassification(
	rows: RemappedCategory[],
	query: SheetQuery,
	fallback: {
		category: string;
		subcategory: string | null;
		discipline: string;
		platform: string;
		topic: string | null;
	}
): {
	category: string;
	subcategory: string | null;
	discipline: string;
	platform: string;
	topic: string | null;
	sheet: SheetPatch | null;
} {
	const match = lookupCorrectedCategory(rows, query);
	if (!match) return { ...fallback, sheet: null };
	const patch = sheetPatch(match, fallback);
	return {
		category: patch.category,
		subcategory: patch.subcategory,
		discipline: patch.discipline,
		platform: patch.platform,
		topic: patch.topic,
		sheet: patch
	};
}

export function sheetPatch(
	sheet: RemappedCategory,
	fallback: { discipline: string; platform: string }
): SheetPatch {
	const designDiscipline = sheet.design_discipline.trim();
	const sheetPlatform = sheet.platform.trim();
	return {
		category: sheet.category_short_display.trim() || sheet.category.trim(),
		sheetCategory: sheet.category.trim(),
		subcategory: sheet.subcategory.trim() || null,
		discipline: designDiscipline
			? (DISCIPLINE_LABEL[designDiscipline] ?? titleCase(designDiscipline))
			: fallback.discipline,
		platform: sheetPlatform ? publicPlatform(sheetPlatform, fallback.platform) : fallback.platform,
		topic: sheet.topic_display.trim() || null,
		competition: sheet.competition.trim(),
		categoryShortDisplay: sheet.category_short_display.trim(),
		designDiscipline: designDiscipline || null,
		topicDisplay: sheet.topic_display.trim() || null,
		sheetPlatform: sheetPlatform || fallback.platform,
		sheetTopic: sheet.topic.trim() || null,
		sourceParent: sheet.source_parent_category,
		sourceCategory: sheet.source_category,
		sourcePlatform: sheet.source_platform
	};
}

/** Map a stored platform token or an already-public label onto the filter vocabulary. */
export function sheetFields(patch: SheetPatch | null): {
	competition: string | null;
	sheetCategory: string | null;
	categoryShortDisplay: string | null;
	designDiscipline: string | null;
	topicDisplay: string | null;
	sheetPlatform: string | null;
	sheetTopic: string | null;
	sourceParent: string | null;
	sourceCategory: string | null;
	sourcePlatform: string | null;
} {
	if (!patch) {
		return {
			competition: null,
			sheetCategory: null,
			categoryShortDisplay: null,
			designDiscipline: null,
			topicDisplay: null,
			sheetPlatform: null,
			sheetTopic: null,
			sourceParent: null,
			sourceCategory: null,
			sourcePlatform: null
		};
	}
	return {
		competition: patch.competition,
		sheetCategory: patch.sheetCategory,
		categoryShortDisplay: patch.categoryShortDisplay,
		designDiscipline: patch.designDiscipline,
		topicDisplay: patch.topicDisplay,
		sheetPlatform: patch.sheetPlatform,
		sheetTopic: patch.sheetTopic,
		sourceParent: patch.sourceParent,
		sourceCategory: patch.sourceCategory,
		sourcePlatform: patch.sourcePlatform
	};
}

export function publicPlatform(value: string, fallback = 'Other'): string {
	const text = value.trim();
	if (!text) return fallback || 'Other';
	if (PUBLIC_PLATFORMS.has(text)) return text;
	return PLATFORM_LABEL[text.toLowerCase()] ?? fallback ?? 'Other';
}

export type StoredEntryClass = {
	year: number | string;
	category: string;
	subcategory: string | null;
	discipline: string;
	platform: string;
	competition?: string | null;
	sourceParent?: string | null;
	sourceCategory?: string | null;
	sourcePlatform?: string | null;
};

/** Prefer the original class codes. Fall back to the labels already stored on the entry. */
export function planEntryCorrection(
	rows: RemappedCategory[],
	entry: StoredEntryClass
): SheetPatch | null {
	const fromSource =
		entry.sourceParent || entry.sourceCategory
			? lookupCorrectedCategory(rows, {
					year: entry.year,
					competition: entry.competition,
					parent: entry.sourceParent,
					category: entry.sourceCategory,
					platformDetail: entry.sourcePlatform
				})
			: null;
	const match =
		fromSource ??
		lookupStoredClass(rows, {
			year: entry.year,
			competition: entry.competition,
			category: entry.category,
			subcategory: entry.subcategory
		});
	if (!match) return null;
	return sheetPatch(match, {
		discipline: entry.discipline,
		platform: publicPlatform(entry.platform, entry.platform || 'Other')
	});
}

export function publicDiscipline(value: string, fallback: string): string {
	const text = value.trim();
	if (!text) return fallback;
	return DISCIPLINE_LABEL[text] ?? fallback;
}

function asRemapped(row: Record<string, string>): RemappedCategory {
	return {
		year: clean(row.year),
		competition: clean(row.competition),
		category: clean(row.category),
		category_short_display: clean(row.category_short_display),
		subcategory: clean(row.subcategory),
		design_discipline: clean(row.design_discipline),
		platform: clean(row.platform),
		topic: clean(row.topic),
		topic_display: clean(row.topic_display),
		source_parent_category: row.source_parent_category ?? '',
		source_category: row.source_category ?? '',
		source_discipline: row.source_discipline ?? '',
		source_platform: row.source_platform ?? '',
		source_unit: row.source_unit ?? '',
		source_topic: row.source_topic ?? ''
	};
}

function competitionOk(row: RemappedCategory, competition: string | null | undefined): boolean {
	const wanted = clean(competition);
	if (!wanted) return true;
	return same(row.competition, wanted);
}

/**
 * 2025 entries that stored the section name in both source fields and the
 * format on source platform. Only the La Presse sheet rows qualify.
 */
function laPresseRow(
	pool: RemappedCategory[],
	parent: string,
	category: string,
	detail: string
): RemappedCategory | null {
	if (!parent || !detail) return null;
	if (category && !same(category, parent)) return null;
	const format = platformFormat(detail);
	const medium = platformMedium(detail);
	if (!format) return null;
	return onlyOne(
		pool.filter((row) => {
			const source = norm(row.source_category);
			return (
				same(row.source_parent_category, parent) &&
				source.includes('lapresse') &&
				source.includes(format) &&
				(!medium || same(row.platform, medium) || same(row.source_platform, medium))
			);
		})
	);
}

function platformFormat(detail: string): string {
	const text = norm(detail);
	const colon = text.lastIndexOf(':');
	const format = (colon >= 0 ? text.slice(colon + 1) : text).trim();
	return format.endsWith('s') ? format.slice(0, -1) : format;
}

function platformMedium(detail: string): string {
	const text = norm(detail);
	const colon = text.indexOf(':');
	if (colon < 0) return '';
	return text.slice(0, colon).trim();
}

function exactPair(row: RemappedCategory, parent: string, category: string): boolean {
	return same(row.source_parent_category, parent) && same(row.source_category, category);
}

function formatPair(row: RemappedCategory, parent: string, detail: string): boolean {
	return same(row.source_parent_category, parent) && detailFits(row.source_category, detail);
}

function detailFits(sourceCategory: string, detail: string): boolean {
	const left = norm(sourceCategory);
	const right = norm(detail);
	if (!left || !right) return false;
	return left === right || left.endsWith(` ${right}`);
}

function subcategoryStarts(sheetSubcategory: string, stored: string): boolean {
	const left = norm(sheetSubcategory);
	const right = norm(stored);
	if (!left || !right || left === right) return false;
	return left.startsWith(`${right} `) || left.startsWith(`${right}(`);
}

function onlyOne(rows: RemappedCategory[]): RemappedCategory | null {
	const uniq = new Map<string, RemappedCategory>();
	for (const row of rows) uniq.set(signature(row), row);
	if (uniq.size !== 1) return null;
	return [...uniq.values()][0];
}

function signature(row: RemappedCategory): string {
	return [
		row.competition,
		row.category,
		row.category_short_display,
		row.subcategory,
		row.design_discipline,
		row.platform,
		row.topic,
		row.topic_display
	].join('\u001f');
}

function same(left: string, right: string): boolean {
	const a = norm(left);
	const b = norm(right);
	return a.length > 0 && a === b;
}

function norm(value: string): string {
	return clean(value).replace(/[’‘]/g, "'").replace(/[–—]/g, '-').toLowerCase();
}

function clean(value: string | null | undefined): string {
	return (value ?? '')
		.replace(/[\u00a0\u2000-\u200b\u202f\u205f\u3000]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

function titleCase(value: string): string {
	return value
		.split('_')
		.filter(Boolean)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(' ');
}
