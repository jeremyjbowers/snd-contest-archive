<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import type { ResolvedPathname } from '$app/types';
	import { SPECIAL_FILTERS, type EntryQuery, type Facets } from '$lib/catalog/types';
	import {
		queryFromSearchParams,
		setOrDelete,
		toggleListParam,
		type ListParam
	} from '$lib/catalog/url';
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

	let pendingSearch = $state<string | null>(null); // optimistic URL params while goto() is in flight
	let navToken = 0;

	const currentParams = $derived(
		pendingSearch === null ? page.url.searchParams : new URLSearchParams(pendingSearch)
	);
	const activeQuery = $derived(
		pendingSearch === null ? query : queryFromSearchParams(currentParams)
	);

	// Local drafts; kept aligned when the URL (and thus `query`) changes.
	let search = $derived(activeQuery.q ?? '');
	let yearMin = $derived(activeQuery.yearMin ?? facets.yearMin);
	let yearMax = $derived(activeQuery.yearMax ?? facets.yearMax);
	let orgSearch = $state('');
	let categorySearch = $state('');
	let topicSearch = $state('');
	let extraOpen = $state(false);
	let searchSheetOpen = $state(false);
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
					selected: activeQuery.organizations,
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
					selected: activeQuery.categories,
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
		const params = new URLSearchParams(currentParams);
		mutate(params);
		const qs = params.toString();
		pendingSearch = qs;
		const token = ++navToken;
		const pathname = page.url.pathname;
		const path = (qs ? `${pathname}?${qs}` : pathname) as ResolvedPathname;
		// stay on the current archive or favorites path
		void goto(path, { replaceState: true, keepFocus: true, noScroll: true }).finally(() => {
			if (token === navToken) pendingSearch = null;
		});
	}

	function toggle(key: ListParam, value: string) {
		navigate((params) => toggleListParam(params, key, value));
	}

	function resetParam(key: ListParam) {
		if (!currentParams.has(key)) return;
		navigate((params) => params.delete(key));
	}

	function resetYears() {
		yearMin = facets.yearMin;
		yearMax = facets.yearMax;
		if (!currentParams.has('yearMin') && !currentParams.has('yearMax')) return;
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
				onkeydown={(event) => {
					if (event.key !== 'Enter') return;
					if (isMobile.current) {
						event.preventDefault();
						event.currentTarget.blur(); // dismiss phone keyboard
						commit();
						searchSheetOpen = false;
						return;
					}
					commit();
				}}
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
					onmousedown={(event) => event.preventDefault()}
					onclick={clear}
				>
					<span class="clear-icon"><PlusMinus size={18} /></span>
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
			<FilterSection
				title="Search"
				count={activeQuery.q ? 1 : 0}
				bind:sheetOpen={searchSheetOpen}
			>
				{@render searchField()}
			</FilterSection>
		{:else}
			<section class="search-block">
				<span class="search-title all-caps-serif">Search for...</span>
				{@render searchField()}
			</section>
		{/if}

		<FilterSection
			title="design discipline"
			count={activeQuery.disciplines.length}
			onreset={() => resetParam('discipline')}
		>
			<OptionList
				items={facets.disciplines}
				selected={activeQuery.disciplines}
				showAll
				onselect={(value) => toggle('discipline', value)}
			/>
		</FilterSection>

		<FilterSection
			title="Award"
			count={activeQuery.awards.length}
			onreset={() => resetParam('award')}
		>
			<OptionList
				items={facets.awards}
				selected={activeQuery.awards}
				showAll
				onselect={(value) => toggle('award', value)}
			/>
		</FilterSection>

		<FilterSection
			title="Platform"
			count={activeQuery.platforms.length}
			onreset={() => resetParam('platform')}
		>
			<OptionList
				items={facets.platforms}
				selected={activeQuery.platforms}
				onselect={(value) => toggle('platform', value)}
			/>
		</FilterSection>

		<FilterSection
			title="Years"
			startsOpen={false}
			count={activeQuery.yearMin == null && activeQuery.yearMax == null ? 0 : 1}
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
					count={activeQuery.organizations.length}
					onreset={isMobile.current
						? undefined
						: () => {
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
						grouped={isMobile.current}
						ignoreLeadingThe
						sample={isMobile.current ? undefined : orgSample}
						selected={activeQuery.organizations}
						browsing={!isMobile.current && activeDrawer === 'org'}
						onbrowse={isMobile.current ? undefined : (trigger) => openDrawer('org', trigger)}
						onreset={isMobile.current
							? () => {
									orgSearch = '';
									resetParam('org');
								}
							: undefined}
						onselect={(value) => toggle('org', value)}
					/>
				</FilterSection>

				<FilterSection
					title="topic"
					startsOpen={false}
					count={activeQuery.topics.length}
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
						showAll
						selected={activeQuery.topics}
						onselect={(value) => toggle('topic', value)}
					/>
				</FilterSection>

				<FilterSection
					title="Category"
					startsOpen={false}
					count={activeQuery.categories.length}
					onreset={isMobile.current
						? undefined
						: () => {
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
						grouped={isMobile.current}
						sample={isMobile.current ? undefined : categorySample}
						selected={activeQuery.categories}
						browsing={!isMobile.current && activeDrawer === 'category'}
						onbrowse={isMobile.current ? undefined : (trigger) => openDrawer('category', trigger)}
						onreset={isMobile.current
							? () => {
									categorySearch = '';
									resetParam('category');
								}
							: undefined}
						onselect={(value) => toggle('category', value)}
					/>
				</FilterSection>

				<FilterSection
					title="special category"
					startsOpen={false}
					count={activeQuery.special.length}
					onreset={() => resetParam('special')}
				>
					<OptionList
						items={[...SPECIAL_FILTERS]}
						selected={activeQuery.special}
						onselect={(value) => toggle('special', value)}
					/>
				</FilterSection>
			</div>
		{/if}
	</div>

	<button
		class="minimal all-caps-serif"
		type="button"
		onclick={() => {
			extraOpen = !extraOpen;
			if (!extraOpen) closeDrawer(false);
		}}
	>
		{extraOpen ? 'hide advanced filters' : 'advanced filters'}
		<PlusMinus minus={extraOpen} size={24} />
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
	.search-title {
		display: block;
		margin-bottom: 12px;
	}

	input[type='text'],
	input:not([type]),
	.nested-search {
		appearance: none;
		width: 100%;
		height: var(--field);
		border: var(--border-width) solid var(--color-ink);
		border-radius: 0;
		background: var(--color-paper);
		padding: 0 8px;
		font-size: 14px;
		font-weight: 300;
	}

	input::placeholder {
		color: var(--color-gray-warm-lighter);
	}

	.field {
		--field: 32px; /* defined here too so portaled mobile sheets inherit it */
		position: relative;
		flex: none;
	}

	.field:has(.clear) input {
		padding-right: var(--field);
	}

	.clear {
		position: absolute;
		top: var(--border-width);
		right: var(--border-width);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: calc(var(--field) - 2 * var(--border-width));
		height: calc(var(--field) - 2 * var(--border-width));
		padding: 0;
		color: var(--color-gray-warm);
	}

	.clear:hover {
		color: var(--color-ink);
	}

	.clear-icon {
		display: flex;
		transform: rotate(45deg);
	}

	.nested-search {
		--field: 32px;
		flex: none;
		margin-bottom: 10px;
	}

	.minimal {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		border-top: var(--border-width) solid var(--color-ink);
		padding: 18px var(--filter-inset);
		color: var(--color-gray-warm-lighter);
		font-size: 14px;
		/* font-weight: 500; */
		text-align: left;
	}

	@media (max-width: 800px) {
		.panel {
			display: contents; /* lets .pills stick for the whole page, not just the rail */
		}

		.field,
		.nested-search {
			--field: 34px;
		}

		.search-block {
			display: none; /* server render, before the Search pill takes over */
		}

		.pills {
			position: sticky;
			top: var(--header-height);
			z-index: 10;
			display: flex;
			gap: 8px;
			margin-inline: calc(-1 * var(--page-gutter)); /* scrolls to the screen edge */
			padding: calc(12px + var(--border-width)) var(--page-gutter)
				calc(12px + var(--border-width));
			overflow-x: auto;
			scrollbar-width: none;
			background:
				linear-gradient(var(--color-ink), var(--color-ink)) center bottom /
					calc(100% - 2 * var(--page-gutter)) var(--border-width) no-repeat,
				var(--color-bg); /* bottom rule inset to the gutter; stays put while pills scroll */
		}

		.pills::-webkit-scrollbar {
			display: none;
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
