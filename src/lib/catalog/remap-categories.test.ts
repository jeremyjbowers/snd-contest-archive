import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseCsv } from './parse-csv';
import { remapCategoryRow, topicDisplay, type CategorySheetRow } from './remap-categories';

function row(
	partial: Partial<CategorySheetRow> & Pick<CategorySheetRow, 'parent_category' | 'category'>
): CategorySheetRow {
	return {
		season: '2020',
		competition: 'SND print',
		discipline: 'page_design',
		platform: 'print_newspaper',
		unit: '',
		topic: 'general',
		...partial
	};
}

test('category names drop the leading code and the multiple-URLs note', () => {
	const mapped = remapCategoryRow(
		row({
			parent_category: '7. Portfolio (multiple URLs)',
			category: '7e. Portfolio: Art Direction (Individual)',
			discipline: 'art_direction',
			topic: 'politics_elections'
		})
	);
	assert.equal(mapped.category, 'Portfolio');
	assert.equal(mapped.category_short_display, 'Portfolio');
	assert.equal(mapped.subcategory, 'Art Direction (Individual)');
	assert.equal(mapped.design_discipline, 'art_direction');
	assert.equal(mapped.topic, 'politics_elections');
	assert.equal(mapped.topic_display, 'Politics & elections');
	assert.equal(mapped.year, '2020');
});

test('the examples from the mapping ticket', () => {
	assert.equal(
		remapCategoryRow(
			row({ parent_category: 'Category 08 - Photography', category: 'Category 08 - Photography' })
		).category,
		'Photography'
	);
	const staff = remapCategoryRow(
		row({
			parent_category: '10L. Staff: Illustration Portfolio',
			category: '10L. Print: Multiple pages'
		})
	);
	assert.equal(staff.category, 'Staff: Illustration Portfolio');
	assert.equal(staff.category_short_display, 'Illustration Portfolio');
	assert.equal(staff.subcategory, 'Print: Multiple pages');

	const worlds = remapCategoryRow(
		row({
			parent_category: "11a. World's Best-Designed: Print Newspaper",
			category: '11a. Print: Multiple pages',
			topic: 'features_arts'
		})
	);
	assert.equal(worlds.category, "World's Best Designed: Print Newspaper");
	assert.equal(worlds.category_short_display, 'Print Newspaper');
	assert.equal(worlds.topic_display, 'Features & arts');

	assert.equal(
		remapCategoryRow(
			row({
				parent_category: '1d. Business, Economy & Technology',
				category: '1d. Business, Economy & Technology'
			})
		).category_short_display,
		'Business, Economy & Technology'
	);
	assert.equal(
		remapCategoryRow(
			row({
				parent_category: 'Category 10J - Features',
				category: 'Category 10Ja - (175,000 and over)'
			})
		).subcategory,
		'175,000 and over'
	);
	assert.equal(
		remapCategoryRow(
			row({
				parent_category: 'Category 3A - Front Page',
				category: 'Category 3Aa - Broadsheet (175,000 and over)'
			})
		).subcategory,
		'Broadsheet (175,000 and over)'
	);
	assert.equal(
		remapCategoryRow(
			row({
				parent_category: 'Category 11 - Combination Print & Digital',
				category: 'Category 11B - Combination Print & Digital (Sports)',
				topic: 'sports'
			})
		).subcategory,
		'Sports'
	);
	assert.equal(
		remapCategoryRow(
			row({
				parent_category: '3. Page elements / format',
				category: '3j. Format: Use of Video'
			})
		).subcategory,
		'Use of Video'
	);
	assert.equal(
		remapCategoryRow(row({ parent_category: '1. Page Design', category: '1a Front Page' }))
			.subcategory,
		'Front Page'
	);
	assert.equal(
		remapCategoryRow(
			row({
				parent_category: '4. Illustration',
				category: '4a. Illustration: Commissioned Illustration (single)'
			})
		).subcategory,
		'Commissioned Illustration (single)'
	);
	assert.equal(
		remapCategoryRow(
			row({
				parent_category: 'Category 07 - Illustration',
				category: 'Category 7A - Single Illustration (News)'
			})
		).subcategory,
		'Single Illustration (News)'
	);
});

test('short filter labels are singular', () => {
	const mapped = remapCategoryRow(
		row({
			parent_category: '10c. Individual: Infographics Portfolio',
			category: '10c. Digital: Single URL'
		})
	);
	assert.equal(mapped.category, 'Individual: Infographics Portfolio');
	assert.equal(mapped.category_short_display, 'Infographic Portfolio');
	assert.equal(
		remapCategoryRow(
			row({
				parent_category: "8. Portfolios and World's Best",
				category: '8a. Individual: News and Business Portfolio'
			})
		).category_short_display,
		"Portfolio and World's Best"
	);
});

test('topic labels follow the sheet, including the local and regional wording', () => {
	assert.equal(topicDisplay('science_environment'), 'Science & environment');
	assert.equal(topicDisplay('social_issues'), 'Social issues');
	assert.equal(topicDisplay('local_regional'), 'Local & regional issues');
	assert.equal(topicDisplay('opinion'), 'Opinion');
	assert.equal(topicDisplay('health'), 'Health');
});

test('every 2020–2025 sheet row keeps its discipline, platform, and topic', () => {
	const text = readFileSync(
		new URL('../../../data/snd-category-mapping.csv', import.meta.url),
		'utf8'
	);
	const rows = parseCsv(text.replace(/^\uFEFF/, ''));
	assert.equal(rows.length, 1194);
	const years = new Set(rows.map((row) => row.season));
	assert.deepEqual([...years].sort(), ['2020', '2021', '2022', '2023', '2024', '2025']);
	for (const source of rows) {
		const mapped = remapCategoryRow(source as CategorySheetRow);
		assert.equal(mapped.design_discipline, source.discipline.trim());
		assert.equal(mapped.platform, source.platform.trim());
		assert.equal(mapped.topic, source.topic.trim());
		assert.equal(mapped.year, source.season.trim());
		assert.ok(mapped.topic_display);
	}
});
