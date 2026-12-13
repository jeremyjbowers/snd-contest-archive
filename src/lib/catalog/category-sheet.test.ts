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

test('a unique source category matches when the parent is blank or wrong', () => {
	for (const year of [2022, 2023]) {
		const patch = planEntryCorrection(sheet, {
			year,
			category: 'Experimental design',
			subcategory: null,
			discipline: 'Other',
			platform: 'Digital',
			competition: 'SND digital',
			sourceParent: '',
			sourceCategory: '9. Experimental design'
		});
		assert.equal(patch?.category, 'Experimental Design');
		assert.equal(patch?.categoryShortDisplay, 'Experimental Design');
		assert.equal(patch?.subcategory, 'Experimental design');
		assert.equal(patch?.designDiscipline, 'experimental');
		assert.equal(patch?.discipline, 'Experimental');
		assert.equal(patch?.sheetPlatform, 'digital');
		assert.equal(patch?.sheetTopic, 'general');
		assert.equal(patch?.topicDisplay, 'General');
	}

	const features = planEntryCorrection(sheet, {
		year: 2023,
		category: 'Category 2F - Features Section',
		subcategory: null,
		discipline: 'News design',
		platform: 'Print',
		competition: 'SND print',
		sourceParent: 'La Nacion SA',
		sourceCategory: 'Category 2F - Features Section'
	});
	assert.equal(features?.sheetCategory, 'Section Design');
	assert.equal(features?.categoryShortDisplay, 'Section');
	assert.equal(features?.subcategory, 'Features Section');
	assert.equal(features?.designDiscipline, 'page_design');
	assert.equal(features?.discipline, 'News design');
	assert.equal(features?.sheetPlatform, 'print_newspaper');
	assert.equal(features?.sheetTopic, 'features_arts');
	assert.equal(features?.topicDisplay, 'Features & arts');
});

test('2025 La Presse rows match their sheet lines', () => {
	const single = planEntryCorrection(sheet, {
		year: 2025,
		category: 'Story Page Design',
		subcategory: null,
		discipline: 'News design',
		platform: 'Digital',
		competition: 'SND integrated',
		sourceParent: '1. Story Page Design',
		sourceCategory: '1. Story Page Design',
		sourcePlatform: 'Digital: Single URL'
	});
	assert.equal(single?.sheetCategory, 'Story Page Design');
	assert.equal(single?.categoryShortDisplay, 'Page Design');
	assert.equal(single?.subcategory, 'LaPresse: Single URL');
	assert.equal(single?.designDiscipline, 'page_design');
	assert.equal(single?.discipline, 'News design');
	assert.equal(single?.sheetPlatform, 'digital');
	assert.equal(single?.sheetTopic, 'general');
	assert.equal(single?.topicDisplay, 'General');

	const multiple = planEntryCorrection(sheet, {
		year: 2025,
		category: 'Line of Coverage',
		subcategory: null,
		discipline: 'News design',
		platform: 'Digital',
		competition: 'SND integrated',
		sourceParent: '3. Line of Coverage',
		sourceCategory: '3. Line of Coverage',
		sourcePlatform: 'Digital: Multiple URLs'
	});
	assert.equal(multiple?.sheetCategory, 'Line of Coverage');
	assert.equal(multiple?.categoryShortDisplay, 'Line of Coverage');
	assert.equal(multiple?.subcategory, 'LaPresse: Multiple URLs');
	assert.equal(multiple?.designDiscipline, 'page_design');
	assert.equal(multiple?.sheetPlatform, 'digital');
	assert.equal(multiple?.topicDisplay, 'General');

	const printSection = lookupCorrectedCategory(sheet, {
		year: 2025,
		competition: 'SND integrated',
		parent: '1. Story Page Design',
		category: '1. Story Page Design',
		platformDetail: 'Print: Single page'
	});
	assert.equal(printSection, null);
});

test('two sheet rows with one source category are left unmatched', () => {
	const base = sheet.find((row) => row.source_category === '9. Experimental design');
	assert.ok(base);
	const rows = [
		{ ...base!, year: '2023', source_parent_category: 'Parent A', category: 'One' },
		{ ...base!, year: '2023', source_parent_category: 'Parent B', category: 'Two' }
	];
	const match = lookupCorrectedCategory(rows, {
		year: 2023,
		competition: 'SND digital',
		parent: 'Wrong parent',
		category: '9. Experimental design'
	});
	assert.equal(match, null);
});
