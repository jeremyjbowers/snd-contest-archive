import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildFacets, filterEntries, toSummary } from '../filter';
import { parseCsv } from '../parse-csv';
import type { Access, Catalog, Credit, Entry, EntryQuery } from '../types';

function parseCredits(value: string): Credit[] {
	if (!value) return [];
	return value.split(';').map((part) => {
		const [name, role] = part.split('|').map((piece) => piece.trim());
		return { name: name ?? '', role: role ?? '' };
	});
}

function parseImages(value: string) {
	return value
		.split('|')
		.map((piece) => piece.trim())
		.filter(Boolean);
}

function flag(value: string) {
	return value === '1' || value.toLowerCase() === 'true';
}

function rowToEntry(row: Record<string, string>): Entry {
	const images = parseImages(row.images || row.thumbnail);
	return {
		id: row.id,
		title: row.title,
		publication: row.publication,
		year: Number(row.year),
		award: row.award,
		category: row.category,
		categoryShortDisplay: row.category_short_display || null,
		subcategory: row.subcategory || null,
		discipline: row.discipline,
		platform: row.platform,
		topic: row.topic || null,
		description: row.description || null,
		citation: row.citation || null,
		links: (row.url ?? '')
			.split(/\s+/)
			.map((link) => link.trim())
			.filter(Boolean),
		thumbnail: row.thumbnail || images[0] || '',
		images,
		credits: parseCredits(row.credits),
		awards: row.awards
			? row.awards
					.split('|')
					.map((award) => award.trim())
					.filter(Boolean)
			: row.award
				? [row.award]
				: [],
		student: flag(row.student),
		nonEditorial: flag(row.non_editorial),
		multiWinner: flag(row.multi_winner),
		access: (row.access as Access) || 'public'
	};
}

const CSV_COLUMNS = [
	'id',
	'title',
	'publication',
	'year',
	'award',
	'category',
	'subcategory',
	'discipline',
	'platform',
	'topic',
	'description',
	'citation',
	'url',
	'thumbnail',
	'images',
	'credits',
	'awards',
	'student',
	'non_editorial',
	'multi_winner',
	'access'
] as const;

function csvField(value: string) {
	if (/[",\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
	return value;
}

function entriesToCsv(entries: Entry[]) {
	const lines = [CSV_COLUMNS.join(',')];
	for (const entry of entries) {
		const row: Record<(typeof CSV_COLUMNS)[number], string> = {
			id: entry.id,
			title: entry.title,
			publication: entry.publication,
			year: String(entry.year),
			award: entry.award,
			category: entry.category,
			subcategory: entry.subcategory ?? '',
			discipline: entry.discipline,
			platform: entry.platform,
			topic: entry.topic ?? '',
			description: entry.description ?? '',
			citation: entry.citation ?? '',
			url: entry.links.join('\n'),
			thumbnail: entry.thumbnail,
			images: entry.images.join('|'),
			credits: entry.credits.map((credit) => `${credit.name}|${credit.role}`).join('; '),
			awards: entry.awards.join('|'),
			student: entry.student ? '1' : '0',
			non_editorial: entry.nonEditorial ? '1' : '0',
			multi_winner: entry.multiWinner ? '1' : '0',
			access: entry.access
		};
		lines.push(CSV_COLUMNS.map((column) => csvField(row[column])).join(','));
	}
	return `${lines.join('\n')}\n`;
}

export function createCsvCatalog(relativePath: string): Catalog {
	const filePath = resolve(process.cwd(), relativePath);
	let cache: Entry[] | null = null;

	async function load() {
		if (cache) return cache;
		const text = await readFile(filePath, 'utf8');
		cache = parseCsv(text)
			.filter((row) => row.id)
			.map(rowToEntry);
		return cache;
	}

	return {
		async listEntries(query?: Partial<EntryQuery>) {
			const entries = await load();
			return filterEntries(entries, query).map(toSummary);
		},
		async browse(query?: Partial<EntryQuery>) {
			return filterEntries(await load(), query).map(toSummary);
		},
		async saveEntry(entry: Entry) {
			const entries = (await load()).filter((row) => row.id !== entry.id);
			entries.push(entry);
			entries.sort((a, b) => a.title.localeCompare(b.title));
			await writeFile(filePath, entriesToCsv(entries));
			cache = entries;
		},
		async deleteEntry(id: string) {
			const entries = (await load()).filter((row) => row.id !== id);
			await writeFile(filePath, entriesToCsv(entries));
			cache = entries;
		},
		async getEntry(id: string) {
			const entries = await load();
			return entries.find((entry) => entry.id === id) ?? null;
		},
		async getFacets() {
			return buildFacets(await load());
		}
	};
}
