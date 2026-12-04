import { getCatalog } from '$lib/catalog';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const q = url.searchParams.get('q') ?? '';
	const entries = await getCatalog().browse(q.trim() ? { q: q.trim() } : {});
	entries.sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));
	return { q, entries };
};
