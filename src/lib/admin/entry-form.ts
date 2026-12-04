import type { Access, Credit, Entry } from '$lib/catalog/types';

const ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/;

export type EntryInput = {
	id: string;
	title: string;
	publication: string;
	year: string;
	award: string;
	awards: string;
	category: string;
	subcategory: string;
	discipline: string;
	platform: string;
	topic: string;
	description: string;
	citation: string;
	links: string;
	thumbnail: string;
	images: string;
	credits: string;
	student: boolean;
	nonEditorial: boolean;
	multiWinner: boolean;
	access: string;
};

export function emptyInput(): EntryInput {
	return {
		id: '',
		title: '',
		publication: '',
		year: String(new Date().getFullYear()),
		award: '',
		awards: '',
		category: '',
		subcategory: '',
		discipline: '',
		platform: '',
		topic: '',
		description: '',
		citation: '',
		links: '',
		thumbnail: '',
		images: '',
		credits: '',
		student: false,
		nonEditorial: false,
		multiWinner: false,
		access: 'public'
	};
}

export function inputFromEntry(entry: Entry): EntryInput {
	return {
		id: entry.id,
		title: entry.title,
		publication: entry.publication,
		year: String(entry.year),
		award: entry.award,
		awards: (entry.awards.length ? entry.awards : [entry.award]).filter(Boolean).join('\n'),
		category: entry.category,
		subcategory: entry.subcategory ?? '',
		discipline: entry.discipline,
		platform: entry.platform,
		topic: entry.topic ?? '',
		description: entry.description ?? '',
		citation: entry.citation ?? '',
		links: entry.links.join('\n'),
		thumbnail: entry.thumbnail,
		images: entry.images.join('\n'),
		credits: entry.credits.map((credit) => `${credit.name}|${credit.role}`).join('\n'),
		student: entry.student,
		nonEditorial: entry.nonEditorial,
		multiWinner: entry.multiWinner,
		access: entry.access
	};
}

export function entryFromInput(
	input: EntryInput
): { ok: true; entry: Entry } | { ok: false; error: string } {
	const id = input.id.trim();
	if (!ID.test(id))
		return { ok: false, error: 'Use a short id of letters, numbers, dots, or hyphens.' };
	const title = input.title.trim();
	const publication = input.publication.trim();
	const award = input.award.trim();
	const category = input.category.trim();
	const discipline = input.discipline.trim();
	const platform = input.platform.trim();
	if (!title || !publication || !award || !category || !discipline || !platform) {
		return {
			ok: false,
			error: 'Title, publication, award, category, discipline, and platform are required.'
		};
	}
	const year = Number(input.year);
	if (!Number.isInteger(year) || year < 1900 || year > 2100) {
		return { ok: false, error: 'Year needs to be a whole number.' };
	}
	const access: Access = input.access === 'member' ? 'member' : 'public';
	const awards = lines(input.awards);
	if (!awards.includes(award)) awards.unshift(award);
	let credits: Credit[];
	try {
		credits = parseCredits(input.credits);
	} catch (error) {
		return { ok: false, error: error instanceof Error ? error.message : 'Check the credits.' };
	}
	const images = lines(input.images);
	const thumbnail = input.thumbnail.trim() || images[0] || '';
	return {
		ok: true,
		entry: {
			id,
			title,
			publication,
			year,
			award,
			category,
			subcategory: blank(input.subcategory),
			discipline,
			platform,
			topic: blank(input.topic),
			description: blank(input.description),
			citation: blank(input.citation),
			links: lines(input.links),
			thumbnail,
			images: images.length ? images : thumbnail ? [thumbnail] : [],
			credits,
			awards,
			student: input.student,
			nonEditorial: input.nonEditorial,
			multiWinner: input.multiWinner,
			access
		}
	};
}

export function inputFromForm(data: FormData, id: string): EntryInput {
	const text = (name: string) => String(data.get(name) ?? '');
	return {
		id,
		title: text('title'),
		publication: text('publication'),
		year: text('year'),
		award: text('award'),
		awards: text('awards'),
		category: text('category'),
		subcategory: text('subcategory'),
		discipline: text('discipline'),
		platform: text('platform'),
		topic: text('topic'),
		description: text('description'),
		citation: text('citation'),
		links: text('links'),
		thumbnail: text('thumbnail'),
		images: text('images'),
		credits: text('credits'),
		student: data.get('student') === 'on',
		nonEditorial: data.get('nonEditorial') === 'on',
		multiWinner: data.get('multiWinner') === 'on',
		access: text('access')
	};
}

function lines(value: string): string[] {
	return value
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter(Boolean);
}

function blank(value: string): string | null {
	const trimmed = value.trim();
	return trimmed ? trimmed : null;
}

function parseCredits(value: string): Credit[] {
	const credits: Credit[] = [];
	for (const line of lines(value)) {
		const [name, role] = line.split('|').map((piece) => piece.trim());
		if (!name) throw new Error('Each credit needs a name before the |.');
		credits.push({ name, role: role ?? '' });
	}
	return credits;
}
