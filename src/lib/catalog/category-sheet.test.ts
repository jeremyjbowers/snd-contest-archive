import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	REQUIRED_SHEET_COLUMNS,
	loadCorrectedSheet,
	lookupCorrectedCategory,
	lookupStoredClass,
	planEntryCorrection,
	publicPlatform,
	sheetPatch
} from './category-sheet';

const sheet = loadCorrectedSheet();

test('the corrected sheet covers every 2020–2025 competition', () => {
	assert.equal(sheet.length, 1193);
	const years = new Set(sheet.map((row) => row.year));
	assert.deepEqual([...years].sort(), ['2020', '2021', '2022', '2023', '2024', '2025']);
	const competitions = new Set(sheet.map((row) => row.competition));
	assert.deepEqual([...competitions].sort(), ['SND digital', 'SND integrated', 'SND print']);
	for (const row of sheet) {
		for (const column of REQUIRED_SHEET_COLUMNS) {
			assert.equal(typeof row[column], 'string');
		}
		assert.ok(row.year);
		assert.ok(row.competition);
		assert.ok(row.category);
		assert.ok(row.category_short_display);
		assert.ok(row.subcategory);
		assert.ok(row.topic);
		assert.ok(row.topic_display);
	}
	const integrated = new Set(
		sheet.filter((row) => row.year === '2024' || row.year === '2025').map((row) => row.competition)
	);
	assert.deepEqual([...integrated], ['SND integrated']);
});

test('a 2025 source class keeps the corrected columns', () => {
	const match = lookupCorrectedCategory(sheet, {
		year: 2025,
		competition: 'SND integrated',
		category: '6a. Newspaper: Front Page',
		subcategory: '6a. Print: Single page'
	});
	assert.ok(match);
	assert.equal(match?.category, 'Newspaper: Front Page');
	assert.equal(match?.category_short_display, 'Front Page');
	assert.equal(match?.subcategory, 'Print: Single page');
	assert.equal(match?.design_discipline, 'page_design');
	assert.equal(match?.platform, 'print_newspaper');
	assert.equal(match?.topic_display, 'General');
	const patch = sheetPatch(match!, { discipline: 'News design', platform: 'Print' });
	assert.equal(patch.category, 'Front Page');
	assert.equal(patch.discipline, 'News design');
	assert.equal(patch.platform, 'Print');
	assert.equal(patch.sheetPlatform, 'print_newspaper');
	assert.equal(publicPlatform(patch.sheetPlatform), 'Print');
});

test('platform detail distinguishes two formats of one subject', () => {
	const single = lookupCorrectedCategory(sheet, {
		year: 2025,
		competition: 'SND integrated',
		category: '1b. International',
		platformDetail: 'Digital: Single URL'
	});
	const print = lookupCorrectedCategory(sheet, {
		year: 2025,
		competition: 'SND integrated',
		category: '1b. International',
		platformDetail: 'Print: Single page'
	});
	assert.equal(single?.subcategory, 'Digital: Single URL');
	assert.equal(single?.platform, 'digital');
	assert.equal(single?.design_discipline, 'page_design');
	assert.equal(print?.subcategory, 'Print: Single page');
	assert.equal(print?.platform, 'print_newspaper');
	assert.notEqual(single?.source_category, print?.source_category);
});

test('2024 parent and category land on the infographics row', () => {
	const match = lookupCorrectedCategory(sheet, {
		year: 2024,
		competition: 'SND integrated',
		parent: '2. Infographics',
		category: '2e. Environment & Science'
	});
	assert.equal(match?.category_short_display, 'Infographics');
	assert.equal(match?.subcategory, 'Environment & Science');
	assert.equal(match?.design_discipline, 'infographics');
	assert.equal(match?.topic, 'science_environment');
	assert.equal(match?.topic_display, 'Science & environment');
});

test('a stored class can be corrected without the original code', () => {
	const patch = planEntryCorrection(sheet, {
		year: 2020,
		category: 'Infographics',
		subcategory: 'Health/Coronavirus',
		discipline: 'Infographics',
		platform: 'Digital',
		competition: 'SND digital'
	});
	assert.equal(patch?.categoryShortDisplay, 'Infographics');
	assert.equal(patch?.subcategory, 'Health/Coronavirus');
	assert.equal(patch?.competition, 'SND digital');
	assert.equal(patch?.sheetTopic, 'health');
});

test('2021 format rows use the page-elements label', () => {
	const patch = planEntryCorrection(sheet, {
		year: 2021,
		category: 'Format',
		subcategory: 'Use of Photography',
		discipline: 'Photography',
		platform: 'Digital',
		competition: 'SND digital'
	});
	assert.equal(patch?.categoryShortDisplay, 'Page Elements');
	assert.equal(patch?.subcategory, 'Use of Photography');
});

test('two portfolio classes are not guessed apart', () => {
	const match = lookupStoredClass(sheet, {
		year: 2021,
		competition: 'SND digital',
		category: 'Portfolio',
		subcategory: 'Combination'
	});
	assert.equal(match, null);
});
