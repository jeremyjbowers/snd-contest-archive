import assert from 'node:assert/strict';
import test from 'node:test';
import { buildFacets, filterEntries } from './filter';
import type { Entry } from './types';

function entry(patch: Partial<Entry> & Pick<Entry, 'id'>): Entry {
	return {
		title: patch.id,
		publication: 'Paper',
		year: 2024,
		award: 'Gold',
		category: 'News',
		subcategory: null,
		discipline: 'News design',
		platform: 'Print',
		topic: null,
		description: null,
		citation: null,
		links: [],
		thumbnail: '',
		images: [],
		credits: [],
		awards: ['Gold'],
		student: false,
		nonEditorial: false,
		multiWinner: false,
		access: 'public',
		...patch
	};
}

const rows = [
	entry({
		id: 'maps',
		title: 'Lines of Advance',
		category: 'Illustration',
		subcategory: 'Weekly section',
		topic: 'Conflict',
		credits: [{ name: 'Ingrid Holm', role: 'Illustrator' }]
	}),
	entry({
		id: 'budget',
		title: 'Where the Money Goes',
		category: 'Infographic',
		credits: [{ name: 'Harper Quinn', role: 'Designer' }]
	})
];

test('the main search matches a category, subcategory, or topic', () => {
	assert.deepEqual(
		filterEntries(rows, { q: 'illustration' }).map((row) => row.id),
		['maps']
	);
	assert.deepEqual(
		filterEntries(rows, { q: 'weekly section' }).map((row) => row.id),
		['maps']
	);
	assert.deepEqual(
		filterEntries(rows, { q: 'conflict' }).map((row) => row.id),
		['maps']
	);
});

test('the main search matches a credited name', () => {
	assert.deepEqual(
		filterEntries(rows, { q: 'ingrid' }).map((row) => row.id),
		['maps']
	);
	assert.deepEqual(
		filterEntries(rows, { q: 'harper' }).map((row) => row.id),
		['budget']
	);
});

test('a person query matches the credit and not the title', () => {
	assert.deepEqual(
		filterEntries(rows, { person: 'Quinn' }).map((row) => row.id),
		['budget']
	);
	assert.deepEqual(
		filterEntries(rows, { person: 'Money' }).map((row) => row.id),
		[]
	);
});

test("World's Best awards collapse into one filter option and match every variant", () => {
	const mixed = [
		entry({ id: 'wb', award: "World's Best", awards: ["World's Best"] }),
		entry({
			id: 'designer',
			award: "World's Best Designer",
			awards: ["World's Best Designer"]
		}),
		entry({
			id: 'emerging',
			award: "World's Best Emerging Designer",
			awards: ["World's Best Emerging Designer"]
		}),
		entry({
			id: 'finalist',
			award: 'Gold',
			awards: ['Gold', "World's Best Designed Finalist"]
		}),
		entry({ id: 'gold', award: 'Gold', awards: ['Gold'] })
	];

	const facets = buildFacets(mixed);
	assert.deepEqual(
		facets.awards.filter((award) => award.startsWith("World's Best")),
		["World's Best"]
	);
	assert.deepEqual(
		filterEntries(mixed, { awards: ["World's Best"] }).map((row) => row.id),
		['wb', 'designer', 'emerging', 'finalist']
	);
});

test('category facets and filters use categoryShortDisplay when present', () => {
	const items = [
		entry({ id: 'front', category: 'Newspaper: Front Page', categoryShortDisplay: 'Front Page' }),
		entry({ id: 'legacy', category: 'News', categoryShortDisplay: null })
	];
	assert.deepEqual(buildFacets(items).categories, ['Front Page', 'News']);
	assert.deepEqual(
		filterEntries(items, { categories: ['Front Page'] }).map((row) => row.id),
		['front']
	);
	assert.deepEqual(
		filterEntries(items, { categories: ['Newspaper: Front Page'] }).map((row) => row.id),
		[]
	);
});
