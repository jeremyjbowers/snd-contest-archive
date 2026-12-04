import { env } from '$env/dynamic/private';
import { getCatalog } from '$lib/catalog';
import { isUserAdminPath } from '$lib/auth/admins';
import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, url }) => {
	if (url.pathname === '/admin/login') return { admin: null, catalog: null };
	if (!locals.admin)
		redirect(303, `/admin/login?next=${encodeURIComponent(url.pathname + url.search)}`);
	if (isUserAdminPath(url.pathname) && locals.admin.role !== 'superuser') {
		redirect(303, '/admin/entries');
	}

	const catalogUrl = env.CATALOG_URL ?? 'csv:data/entries.csv';
	const kind = catalogUrl.startsWith('postgres')
		? 'postgres'
		: catalogUrl.startsWith('sqlite')
			? 'sqlite'
			: 'csv';
	try {
		const entries = await getCatalog().browse();
		return { admin: locals.admin, catalog: { kind, entries: entries.length } };
	} catch {
		return { admin: locals.admin, catalog: { kind, entries: null } };
	}
};
