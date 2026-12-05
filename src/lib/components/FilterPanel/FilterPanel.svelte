<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import type { ResolvedPathname } from '$app/types';
	import { SPECIAL_FILTERS, type EntryQuery, type Facets } from '$lib/catalog/types';
	import { setOrDelete, toggleListParam, type ListParam } from '$lib/catalog/url';
	import { isMobile } from '$lib/viewport';
	import { onMount } from 'svelte';
	import { slide } from 'svelte/transition';
	import PlusMinus from '../Icons/PlusMinus.svelte';
	import FilterDrawer from './FilterDrawer.svelte';
	import FilterSection from './FilterSection.svelte';
	import OptionList from './OptionList.svelte';
	import YearRange from './YearRange.svelte';

	const SLIDE_MS = 300;
	const SAMPLE_SIZE = 7;
	type DrawerKind = 'org' | 'category';

	let { facets, query }: { facets: Facets; query: EntryQuery } = $props();

	// Local drafts; kept aligned when the URL (and thus `query`) changes.
	let search = $derived(query.q ?? '');
	let yearMin = $derived(query.yearMin ?? facets.yearMin);
	let yearMax = $derived(query.yearMax ?? facets.yearMax);
	let orgSearch = $state('');
	let categorySearch = $state('');
	let topicSearch = $state('');
	let extraOpen = $state(false);
	let activeDrawer = $state<DrawerKind | null>(null);
	let lastDrawer = $state<DrawerKind>('org'); // holds drawer content steady during exit slide
	let drawerSearch = $state('');
	let drawerTrigger: HTMLButtonElement | null = null;
	let orgSample = $state.raw<string[]>([]);
	let categorySample = $state.raw<string[]>([]);

	function pickSample(list: string[], count: number) {
		const copy = list.slice();
		const limit = Math.min(count, copy.length);
		for (let i = 0; i < limit; i++) {
			const j = i + Math.floor(Math.random() * (copy.length - i));
			[copy[i], copy[j]] = [copy[j], copy[i]];
		}
		return copy.slice(0, limit);
	}

	onMount(() => {
		orgSample = pickSample(facets.organizations, SAMPLE_SIZE);
		categorySample = pickSample(facets.categories, SAMPLE_SIZE);
	});

	const organizations = $derived(
		facets.organizations.filter((name) => name.toLowerCase().includes(orgSearch.toLowerCase()))
	);
	const categories = $derived(
		facets.categories.filter((name) => name.toLowerCase().includes(categorySearch.toLowerCase()))
	);
	const topics = $derived(
		facets.topics.filter((name) => name.toLowerCase().includes(topicSearch.toLowerCase()))
	);

	const drawerKind = $derived(activeDrawer ?? lastDrawer);
	const drawer = $derived(
		drawerKind === 'org'
			? {
					title: 'Organization',
					items: facets.organizations,
					selected: query.organizations,
					placeholder: 'Search for an organization',
					ignoreLeadingThe: true,
					onselect: (value: string) => toggle('org', value),
					onreset: () => {
						drawerSearch = '';
						orgSearch = '';
						resetParam('org');
					}
				}
			: {
					title: 'Category',
					items: facets.categories,
					selected: query.categories,
					placeholder: 'Search for a category',
					ignoreLeadingThe: false,
					onselect: (value: string) => toggle('category', value),
					onreset: () => {
						drawerSearch = '';
						categorySearch = '';
						resetParam('category');
					}
				}
	);

	function openDrawer(kind: DrawerKind, trigger: HTMLButtonElement) {
		if (activeDrawer === kind) {
			closeDrawer(true);
			return;
		}
		lastDrawer = kind;
		activeDrawer = kind;
		drawerTrigger = trigger;
		drawerSearch = kind === 'org' ? orgSearch : categorySearch;
	}

	function closeDrawer(restoreFocus = false) {
		const trigger = drawerTrigger;
		activeDrawer = null;
		drawerTrigger = null;
		drawerSearch = '';
		if (restoreFocus && trigger?.isConnected) trigger.focus();
	}

	function navigate(mutate: (params: URLSearchParams) => void) {
		const params = new URLSearchParams(page.url.searchParams);
		mutate(params);
		const qs = params.toString();
		const pathname = page.url.pathname;
		const path = (qs ? `${pathname}?${qs}` : pathname) as ResolvedPathname;
		// stay on the current archive or favorites path
		void goto(path, { replaceState: true, keepFocus: true, noScroll: true });
	}

	function toggle(key: ListParam, value: string) {
		navigate((params) => toggleListParam(params, key, value));
	}

	function resetParam(key: ListParam) {
		if (!page.url.searchParams.has(key)) return;
		navigate((params) => params.delete(key));
	}

	function resetYears() {
		if (!page.url.searchParams.has('yearMin') && !page.url.searchParams.has('yearMax')) return;
		navigate((params) => {
			params.delete('yearMin');
			params.delete('yearMax');
		});
	}

	function commitSearch() {
		navigate((params) => setOrDelete(params, 'q', search.trim() || undefined));
	}

	function leavingToClear(event: FocusEvent) {
		const next = event.relatedTarget;
		return next instanceof Element && next.getAttribute('data-clear') === 'q';
	}

	function clearSearch() {
		if (!search) return;
		search = '';
		commitSearch();
	}

	function commitYears() {
		if (yearMin > yearMax) [yearMin, yearMax] = [yearMax, yearMin];
		navigate((params) => {
			if (yearMin === facets.yearMin) params.delete('yearMin');
			else params.set('yearMin', String(yearMin));
			if (yearMax === facets.yearMax) params.delete('yearMax');
			else params.set('yearMax', String(yearMax));
		});
	}
</script>

<aside class="panel">
	{#snippet queryField(
		label: string,
		placeholder: string,
		value: string,
		param: 'q',
		clearLabel: string,
		set: (next: string) => void,
		clear: () => void,
		commit: () => void
	)}
		<div class="field">
			<input
				type="text"
				{value}
				{placeholder}
				aria-label={label}
				enterkeyhint="search"
				oninput={(event) => set(event.currentTarget.value)}
				onkeydown={(event) => event.key === 'Enter' && commit()}
				onblur={(event) => {
					if (leavingToClear(event)) return;
					commit();
				}}
			/>
			{#if value}
				<button
					class="clear"
					type="button"
					data-clear={param}
					aria-label={clearLabel}
					onpointerdown={(event) => {
						event.preventDefault();
						clear();
					}}
					onclick={clear}
				>
					clear
				</button>
			{/if}
		</div>
	{/snippet}

	{#snippet searchField()}
		{@render queryField(
			'Search for...',
			'Front pages',
			search,
			'q',
			'Clear search',
			(next) => (search = next),
			clearSearch,
			commitSearch
		)}
	{/snippet}

	<div class="pills">
		{#if isMobile.current}
			<FilterSection title="Search" count={query.q ? 1 : 0}>
				{@render searchField()}
			</FilterSection>
		{:else}
			<section class="search-block">
				<span class="submenu-title">Search for...</span>
				{@render searchField()}
			</section>
		{/if}

		<FilterSection
			title="design discipline"
			count={query.disciplines.length}
			onreset={() => resetParam('discipline')}
		>
			<OptionList
				items={facets.disciplines}
				selected={query.disciplines}
				showAll
				onselect={(value) => toggle('discipline', value)}
			/>
		</FilterSection>

		<FilterSection title="Award" count={query.awards.length} onreset={() => resetParam('award')}>
			<OptionList
				items={facets.awards}
				selected={query.awards}
				showAll
				onselect={(value) => toggle('award', value)}
			/>
		</FilterSection>

		<FilterSection
			title="Platform"
			count={query.platforms.length}
			onreset={() => resetParam('platform')}
		>
			<OptionList
				items={facets.platforms}
				selected={query.platforms}
				onselect={(value) => toggle('platform', value)}
			/>
		</FilterSection>

		<FilterSection
			title="Years"
			startsOpen={false}
			count={query.yearMin == null && query.yearMax == null ? 0 : 1}
			onreset={resetYears}
		>
			<YearRange
				min={facets.yearMin}
				max={facets.yearMax}
				bind:low={yearMin}
				bind:high={yearMax}
				oncommit={commitYears}
			/>
		</FilterSection>

		{#if extraOpen || isMobile.current}
			<div class="extra" transition:slide={{ duration: SLIDE_MS }}>
				<FilterSection
					title="Organization"
					startsOpen={false}
					count={query.organizations.length}
					onreset={() => {
						orgSearch = '';
						resetParam('org');
					}}
				>
					{#snippet before()}
						<input
							class="nested-search"
							type="text"
							bind:value={orgSearch}
							placeholder="Search for an organization"
							aria-label="Filter organizations"
						/>
					{/snippet}
					<OptionList
						items={organizations}
						sourceCount={facets.organizations.length}
						filter={orgSearch}
						pinChecked
						sample={isMobile.current ? undefined : orgSample}
						selected={query.organizations}
						browsing={!isMobile.current && activeDrawer === 'org'}
						onbrowse={isMobile.current ? undefined : (trigger) => openDrawer('org', trigger)}
						onselect={(value) => toggle('org', value)}
					/>
				</FilterSection>

				<FilterSection
					title="topic"
					startsOpen={false}
					count={query.topics.length}
					onreset={() => {
						topicSearch = '';
						resetParam('topic');
					}}
				>
					{#snippet before()}
						<input
							class="nested-search"
							type="text"
							bind:value={topicSearch}
							placeholder="Search for a topic"
							aria-label="Filter topics"
						/>
					{/snippet}
					<OptionList
						items={topics}
						sourceCount={facets.topics.length}
						filter={topicSearch}
						pinChecked
						showAll={!isMobile.current}
						selected={query.topics}
						onselect={(value) => toggle('topic', value)}
					/>
				</FilterSection>

				<FilterSection
					title="Category"
					startsOpen={false}
					count={query.categories.length}
					onreset={() => {
						categorySearch = '';
						resetParam('category');
					}}
				>
					{#snippet before()}
						<input
							class="nested-search"
							type="text"
							bind:value={categorySearch}
							placeholder="Search for a category"
							aria-label="Filter categories"
						/>
					{/snippet}
					<OptionList
						items={categories}
						sourceCount={facets.categories.length}
						filter={categorySearch}
						pinChecked
						sample={isMobile.current ? undefined : categorySample}
						selected={query.categories}
						browsing={!isMobile.current && activeDrawer === 'category'}
						onbrowse={isMobile.current ? undefined : (trigger) => openDrawer('category', trigger)}
						onselect={(value) => toggle('category', value)}
					/>
				</FilterSection>

				<FilterSection
					title="special category"
					startsOpen={false}
					count={query.special.length}
					onreset={() => resetParam('special')}
				>
					<OptionList
						items={[...SPECIAL_FILTERS]}
						selected={query.special}
						onselect={(value) => toggle('special', value)}
					/>
				</FilterSection>
			</div>
		{/if}
	</div>

	<button
		class="minimal slug"
		type="button"
		onclick={() => {
			extraOpen = !extraOpen;
			if (!extraOpen) closeDrawer(false);
		}}
	>
		{extraOpen ? 'hide advanced filters' : 'advanced filters'}
		<PlusMinus minus={extraOpen} size={22} />
	</button>

	{#if !isMobile.current}
		<FilterDrawer
			open={activeDrawer !== null}
			title={drawer.title}
			items={drawer.items}
			selected={drawer.selected}
			placeholder={drawer.placeholder}
			ignoreLeadingThe={drawer.ignoreLeadingThe}
			bind:search={drawerSearch}
			onselect={drawer.onselect}
			onreset={drawer.onreset}
			onclose={closeDrawer}
		/>
	{/if}
</aside>

<style>
	.panel {
		--field: 32px; /* text input height */
		width: 100%;
		flex: none;
		padding-bottom: 48px;
	}

	.search-block {
		display: block;
		width: 100%;
		border-top: var(--border-width) solid var(--color-ink);
		padding: 18px var(--filter-inset);
	}
	.submenu-title {
		display: block;
		font-family: var(--font-serif);
		font-size: 17px;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		margin-bottom: 12px;
	}

	input[type='text'],
	input:not([type]),
	.nested-search {
		width: 100%;
		height: var(--field);
		border: var(--border-width) solid var(--color-ink);
		background: var(--color-input);
		padding: 0 8px;
		font-size: 14px;
		font-weight: 300;
	}

	input::placeholder {
		color: var(--color-faint);
	}

	.field {
		position: relative;
	}

	.field:has(.clear) input {
		padding-right: 58px;
	}

	.clear {
		position: absolute;
		top: var(--border-width);
		right: var(--border-width);
		height: calc(var(--field) - 2 * var(--border-width));
		padding: 0 8px;
		color: var(--color-faint);
		font-size: 14px;
		font-weight: 300;
	}

	.nested-search {
		margin-bottom: 10px;
	}

	.minimal {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		border-top: var(--border-width) solid var(--color-ink);
		padding: 18px 18px 18px var(--filter-inset);
		color: var(--color-muted);
	}

	@media (max-width: 800px) {
		.panel {
			--field: 40px;
			display: contents; /* lets .pills stick for the whole page, not just the rail */
		}

		.search-block {
			display: none; /* server render, before the Search pill takes over */
		}

		.pills {
			position: sticky;
			top: calc(var(--header-height) + var(--border-width));
			z-index: 10;
			display: flex;
			gap: 8px;
			margin-inline: calc(-1 * var(--page-gutter)); /* scrolls to the screen edge */
			padding: 12px var(--page-gutter) calc(12px + var(--border-width));
			overflow-x: auto;
			scrollbar-width: none;
			background:
				linear-gradient(var(--color-ink), var(--color-ink)) center bottom /
					calc(100% - 2 * var(--page-gutter)) var(--border-width) no-repeat,
				var(--color-bg); /* bottom rule inset to the gutter; stays put while pills scroll */
		}

		.extra {
			display: contents;
		}

		input[type='text'],
		input:not([type]),
		.nested-search,
		.clear {
			font-size: 16px; /* iOS Safari zooms into inputs under 16px */
		}

		.minimal {
			display: none;
		}
	}
</style>
