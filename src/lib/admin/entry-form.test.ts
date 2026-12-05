import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyInput, entryFromInput } from './entry-form';

test('an entry form keeps every field the catalog stores', () => {
	const input = emptyInput();
	input.id = 'af-1';
	input.title = 'Night desk';
	input.publication = 'The Gazette';
	input.year = '2024';
	input.award = 'Gold';
	input.awards = "World's Best";
	input.category = 'Feature design';
	input.discipline = 'Infographics';
	input.platform = 'Print';
	input.topic = 'Elections';
	input.description = 'Entrant text';
	input.citation = 'Judges notes';
	input.links = 'https://example.com/a\nhttps://example.com/b';
	input.thumbnail = '/assets/a.jpg';
	input.images = '/assets/a.jpg\n/assets/b.jpg';
	input.credits = 'Ada Lovelace|Designer';
	input.student = true;
	const parsed = entryFromInput(input);
	assert.equal(parsed.ok, true);
	if (!parsed.ok) return;
	assert.deepEqual(parsed.entry.awards, ['Gold', "World's Best"]);
	assert.deepEqual(parsed.entry.links, ['https://example.com/a', 'https://example.com/b']);
	assert.deepEqual(parsed.entry.credits, [{ name: 'Ada Lovelace', role: 'Designer' }]);
	assert.equal(parsed.entry.description, 'Entrant text');
	assert.equal(parsed.entry.citation, 'Judges notes');
	assert.equal(parsed.entry.student, true);
	assert.equal(parsed.entry.access, 'public');
});

test('a credit line without a name is rejected', () => {
	const input = emptyInput();
	input.id = 'af-1';
	input.title = 'Night desk';
	input.publication = 'The Gazette';
	input.award = 'Gold';
	input.category = 'Feature';
	input.discipline = 'News design';
	input.platform = 'Print';
	input.credits = '|Designer';
	const parsed = entryFromInput(input);
	assert.equal(parsed.ok, false);
});
