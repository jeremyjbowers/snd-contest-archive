import { emptyInput, entryFromInput, inputFromEntry, inputFromForm } from '$lib/admin/entry-form';
import { getCatalog } from '$lib/catalog';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	if (params.id === 'new') return { creating: true, input: emptyInput() };
	const entry = await getCatalog().getEntry(params.id);
	if (!entry) error(404, 'No entry with that id');
	return { creating: false, input: inputFromEntry(entry) };
};

export const actions: Actions = {
	save: async ({ request, params }) => {
		const data = await request.formData();
		const id = params.id === 'new' ? String(data.get('id') ?? '') : params.id;
		const input = inputFromForm(data, id);
		const parsed = entryFromInput(input);
		if (!parsed.ok) return fail(400, { input, error: parsed.error });
		const catalog = getCatalog();
		if (params.id === 'new' && (await catalog.getEntry(parsed.entry.id))) {
			return fail(400, { input, error: 'That id is already an entry.' });
		}
		await catalog.saveEntry(parsed.entry);
		redirect(303, `/admin/entries/${parsed.entry.id}`);
	},
	delete: async ({ params }) => {
		if (params.id === 'new') error(404, 'No entry');
		await getCatalog().deleteEntry(params.id);
		redirect(303, '/admin/entries');
	}
};
