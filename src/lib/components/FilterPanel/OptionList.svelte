<script lang="ts">
	import Caret from '../Icons/Caret.svelte';
	import Reload from '../Icons/Reload.svelte';
	import CheckboxRow from './CheckboxRow.svelte';

	const LIMIT = 7; // awards list is longest that we show in full
	const LETTERS = [
		'#', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
		'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'
	] as const;

	let {
		items,
		selected,
		onselect,
		pinChecked = false,
		showAll = false,
		grouped = false,
		ignoreLeadingThe = false,
		filter = '',
		sourceCount,
		sample,
		browsing = false,
		onbrowse,
		onreset
	}: {
		items: string[];
		selected: string[];
		onselect: (value: string) => void;
		pinChecked?: boolean;
		showAll?: boolean;
		grouped?: boolean;
		ignoreLeadingThe?: boolean;
		filter?: string;
		sourceCount?: number;
		sample?: string[];
		browsing?: boolean;
		onbrowse?: (trigger: HTMLButtonElement) => void;
		onreset?: () => void;
	} = $props();

	let clicks = $state(0); // 1 = next chunk in the rail, 2+ = that chunk scrolls
	let box = $state(0); // row-list height after the first expansion
	let cap = $state(0);
	let hold = $state(0); // list height before a search narrows it
	let listEl: HTMLElement | undefined;

	function trackList(node: HTMLElement) {
		listEl = node;
		return () => {
			if (listEl === node) listEl = undefined;
		};
	}

	const filtering = $derived(filter.trim().length > 0);

	function sortKey(label: string) {
		return ignoreLeadingThe ? label.replace(/^the\s+/i, '') : label;
	}

	function bucketOf(label: string) {
		const clean = sortKey(label).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
		const first = clean[0]?.toUpperCase() ?? '';
		return first >= 'A' && first <= 'Z' ? first : '#';
	}

	const pinnedSelected = $derived(
		grouped && pinChecked ? [...selected].reverse().filter((item) => items.includes(item)) : []
	);

	const alphaGroups = $derived.by(() => {
		if (!grouped) return [];
		const buckets: Record<string, string[]> = {};
		for (const item of items) {
			const letter = bucketOf(item);
			(buckets[letter] ??= []).push(item);
		}
		const result: { letter: string; items: string[] }[] = [];
		for (const letter of LETTERS) {
			const list = buckets[letter];
			if (!list) continue;
			list.sort((a, b) =>
				sortKey(a).localeCompare(sortKey(b), undefined, { sensitivity: 'base', numeric: true })
			);
			result.push({ letter, items: list });
		}
		return result;
	});

	function jumpTo(letter: string) {
		const target = listEl?.querySelector<HTMLElement>(`[data-letter="${CSS.escape(letter)}"]`);
		target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}

	function remember(node: HTMLElement) {
		const observer = new ResizeObserver(() => {
			if (!node.hasAttribute('data-filtering') && node.clientHeight > 0) hold = node.clientHeight;
		});
		observer.observe(node);
		return () => observer.disconnect();
	}
	const fullCount = $derived(sourceCount ?? items.length);
	const count = $derived(LIMIT * (clicks + 1));

	const ordered = $derived.by(() => {
		if (!pinChecked) return items;
		const picked = new Set(selected);
		const top = [...selected].reverse().filter((item) => picked.has(item) && items.includes(item));
		const rest = items.filter((item) => !picked.has(item));
		return [...top, ...rest];
	});

	// Keep a checked row visible even when it would have been past the cutoff.
	const shown = $derived.by(() => {
		if (showAll) return ordered;
		if (onbrowse) {
			if (!filtering && sample?.length) {
				const picked = [...selected].reverse().filter((item) => items.includes(item));
				const pickedSet = new Set(picked);
				const fill = sample.filter((item) => !pickedSet.has(item) && items.includes(item));
				return [...picked, ...fill].slice(0, Math.max(LIMIT, picked.length));
			}
			const head = ordered.slice(0, LIMIT);
			const hiddenPicked = ordered.slice(LIMIT).filter((item) => selected.includes(item));
			return [...hiddenPicked, ...head];
		}
		if (filtering) return ordered;
		const head = ordered.slice(0, count);
		const hiddenPicked = ordered.slice(count).filter((item) => selected.includes(item));
		return [...hiddenPicked, ...head];
	});
	const more = $derived(!showAll && !onbrowse && !filtering && ordered.length > shown.length);
	const scrollable = $derived(
		!showAll && !onbrowse && !filtering && cap > 0 && shown.length > LIMIT * 2
	);

	function openMore() {
		if (filtering) return;
		if (!more) {
			clicks = 0;
			cap = 0;
			return;
		}
		if (clicks >= 1 && cap === 0) cap = box;
		clicks += 1;
	}
</script>

<div class="block" {@attach trackList}>
	{#if grouped}
		{#if alphaGroups.length > 1}
			<nav class="alpha-index" aria-label="Jump to letter">
				{#each alphaGroups as group (group.letter)}
					<button type="button" class="letter-btn" onclick={() => jumpTo(group.letter)}>
						{group.letter}
					</button>
				{/each}
			</nav>
		{/if}
		{#if onreset}
			<button type="button" class="reset slug" onclick={onreset}>
				<Reload size={14} flip />
				Reset
			</button>
		{/if}
		{#if pinnedSelected.length}
			<div class="options pinned">
				{#each pinnedSelected as item (item)}
					<CheckboxRow label={item} checked={true} onchange={() => onselect(item)} />
				{/each}
			</div>
		{/if}
		<div class="alpha-groups">
			{#each alphaGroups as group (group.letter)}
				<div class="alpha-group" data-letter={group.letter}>
					<h3 class="alpha-head slug">{group.letter}</h3>
					<div class="options">
						{#each group.items as item (item)}
							<CheckboxRow
								label={item}
								checked={selected.includes(item)}
								onchange={() => onselect(item)}
							/>
						{/each}
					</div>
				</div>
			{/each}
		</div>
	{:else}
		{#if onbrowse && fullCount > LIMIT}
			<button
				type="button"
				class={['browse slug', { active: browsing }]}
				aria-haspopup="dialog"
				aria-expanded={browsing}
				onclick={(event) => onbrowse(event.currentTarget)}
			>
				Browse all
				<span class="browse-caret"><Caret size={14} /></span>
			</button>
		{/if}
		<div
			class={['options', { scroll: scrollable, locked: !onbrowse && filtering && hold > 0 }]}
			data-filtering={filtering ? '' : undefined}
			style:--cap={cap}
			style:--hold={hold}
			{@attach remember}
			bind:clientHeight={box}
		>
			{#each shown as item (item)}
				<CheckboxRow label={item} checked={selected.includes(item)} onchange={() => onselect(item)} />
			{/each}
		</div>
		{#if !onbrowse && !showAll && fullCount > LIMIT && (filtering || more || clicks > 0)}
			<button
				type="button"
				class="more slug"
				aria-expanded={clicks > 0}
				disabled={filtering}
				onclick={openMore}
			>
				{more || (filtering && clicks === 0) ? 'See more' : 'See less'}
			</button>
		{/if}
	{/if}
</div>

<style>
	.block {
		display: flex;
		flex-direction: column;
		gap: 5px;
	}

	.options {
		display: flex;
		flex-direction: column;
		gap: 5px;
	}

	.options.scroll {
		max-height: calc(var(--cap) * 1px);
		overflow-y: auto;
	}

	.options.locked {
		min-height: calc(var(--hold) * 1px);
		max-height: calc(var(--hold) * 1px);
		overflow-y: auto;
	}

	.more {
		align-self: flex-start;
		margin-left: 23px; /* lines up with the label, past the checkbox */
		color: var(--color-gray-warm);
	}

	.more:hover,
	.browse:hover,
	.browse.active {
		color: var(--color-ink);
	}

	.browse {
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		margin-bottom: 6px;
		color: var(--color-gray-warm);
	}

	.browse-caret {
		display: flex;
		transform: rotate(90deg); /* caret asset points up; aim right */
	}

	.more:disabled {
		opacity: 1;
	}

	.alpha-index {
		display: flex;
		flex-wrap: wrap;
		gap: 2px;
		margin-bottom: 10px;
		padding-bottom: 8px;
		border-bottom: var(--border-width) solid var(--color-gray-neutral);
	}

	.letter-btn {
		min-width: 24px;
		height: 24px;
		padding: 0 4px;
		font-size: 12px;
		font-weight: 500;
		color: var(--color-gray-warm);
	}

	.letter-btn:hover,
	.letter-btn:active {
		color: var(--color-ink);
	}

	.reset {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		align-self: flex-start;
		margin-bottom: 6px;
		padding-block: 6px;
		color: var(--color-gray-warm);
	}

	.reset:hover {
		color: var(--color-ink);
	}

	.pinned {
		padding-bottom: 8px;
		margin-bottom: 8px;
		border-bottom: var(--border-width) solid var(--color-gray-neutral);
	}

	.alpha-groups {
		display: flex;
		flex-direction: column;
		gap: 14px;
	}

	.alpha-group {
		scroll-margin-top: 64px; /* clears sticky mobile sheet header */
	}

	.alpha-head {
		margin: 0 0 4px;
		color: var(--color-gray-warm);
	}

	@media (max-width: 800px) {
		.options {
			gap: 0; /* rows are tall enough on their own */
		}

		.more {
			padding-block: 10px;
		}
	}
</style>
