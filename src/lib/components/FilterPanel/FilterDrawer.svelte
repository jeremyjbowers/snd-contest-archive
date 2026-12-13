<script lang="ts">
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade } from 'svelte/transition';
	import PlusMinus from '../Icons/PlusMinus.svelte';
	import Reload from '../Icons/Reload.svelte';
	import CheckboxRow from './CheckboxRow.svelte';

	const SLIDE_MS = 220;
	const LETTERS = [
		'#',
		'A',
		'B',
		'C',
		'D',
		'E',
		'F',
		'G',
		'H',
		'I',
		'J',
		'K',
		'L',
		'M',
		'N',
		'O',
		'P',
		'Q',
		'R',
		'S',
		'T',
		'U',
		'V',
		'W',
		'X',
		'Y',
		'Z'
	] as const;

	let {
		open = false,
		title = '',
		items = [],
		selected = [],
		placeholder = 'Search',
		search = $bindable(''),
		ignoreLeadingThe = false,
		onselect,
		onreset,
		onclose
	}: {
		open?: boolean;
		title?: string;
		items?: string[];
		selected?: string[];
		placeholder?: string;
		search?: string;
		ignoreLeadingThe?: boolean;
		onselect: (value: string) => void;
		onreset: () => void;
		onclose: (restoreFocus?: boolean) => void;
	} = $props();

	let scroller: HTMLElement | undefined;
	let activeLetter = $state('');
	let cancelFocus: (() => void) | undefined;

	const duration = $derived(prefersReducedMotion.current ? 0 : SLIDE_MS);
	const selectedSet = $derived(new Set(selected));
	const trimmed = $derived(search.trim().toLowerCase());
	const filtered = $derived(
		trimmed ? items.filter((item) => item.toLowerCase().includes(trimmed)) : items
	);

	function sortKey(label: string) {
		return ignoreLeadingThe ? label.replace(/^the\s+/i, '') : label;
	}

	function bucketOf(label: string) {
		const clean = sortKey(label)
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.trim();
		const first = clean[0]?.toUpperCase() ?? '';
		return first >= 'A' && first <= 'Z' ? first : '#';
	}

	const groups = $derived.by(() => {
		const buckets: Record<string, string[]> = {};
		for (const item of filtered) {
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

	const available = $derived(new Set(groups.map((group) => group.letter)));
	const hasNumeric = $derived(items.some((item) => bucketOf(item) === '#'));
	const indexLetters = $derived(hasNumeric ? LETTERS : LETTERS.slice(1));

	function slideX(_node: HTMLElement, { duration: ms = SLIDE_MS }: { duration?: number } = {}) {
		return {
			duration: ms,
			easing: cubicOut,
			css: (t: number) => `transform: translateX(${(t - 1) * 100}%)`
		};
	}

	function focusOnOpen(key: string) {
		return (node: HTMLInputElement) => {
			if (!key) return;
			node.focus({ preventScroll: true });
		};
	}

	function mountToHost(node: HTMLElement) {
		const host = node.closest('[data-drawer-host]');
		if (!host || node.parentNode === host) return;
		host.appendChild(node);
		return () => {
			if (node.parentNode === host) node.remove();
		};
	}

	function trackScroller(node: HTMLElement) {
		scroller = node;
		return () => {
			cancelFocus?.();
			cancelFocus = undefined;
			scroller = undefined;
		};
	}

	function jumpTo(letter: string) {
		if (!scroller) return;
		const target = scroller.querySelector<HTMLElement>(`[data-letter="${CSS.escape(letter)}"]`);
		if (!target) return;
		activeLetter = letter;
		cancelFocus?.();
		cancelFocus = undefined;
		const top = Math.max(0, target.offsetTop - 16);
		const heading = target.querySelector<HTMLElement>('h3');
		if (prefersReducedMotion.current) {
			scroller.scrollTop = top;
			heading?.focus({ preventScroll: true });
			return;
		}
		scroller.scrollTo({ top, behavior: 'smooth' });
		if (!heading) return;
		// Focus after smooth scroll settles so Safari does not cancel the scroll.
		const container = scroller;
		let done = false;
		const finish = () => {
			if (done) return;
			done = true;
			clearTimeout(timer);
			container.removeEventListener('scrollend', finish);
			if (heading.isConnected) heading.focus({ preventScroll: true });
		};
		const timer = setTimeout(finish, 450); // fallback when scrollend is unsupported
		container.addEventListener('scrollend', finish, { once: true });
		cancelFocus = () => {
			done = true;
			clearTimeout(timer);
			container.removeEventListener('scrollend', finish);
		};
	}

	function onKey(event: KeyboardEvent) {
		if (!open) return;
		if (event.key === 'Escape') {
			event.stopPropagation();
			onclose(true);
		}
	}
</script>

<svelte:window onkeydown={onKey} />

<div class="stage" aria-hidden={!open} {@attach mountToHost}>
	{#if open}
		<div
			class="scrim"
			role="presentation"
			transition:fade={{ duration }}
			onclick={() => onclose(false)}
		></div>

		<div
			class="drawer"
			role="dialog"
			aria-modal="false"
			aria-label="Browse all {title}"
			transition:slideX={{ duration }}
		>
			<header class="head">
				<h2 class="all-caps-serif">{title}</h2>
				<span class="sr-only" aria-live="polite">
					{#if trimmed}
						{filtered.length} matching {title.toLowerCase()}
					{/if}
				</span>
				<div class="actions">
					{#if selected.length}
						<button type="button" class="reset slug" onclick={onreset}>
							<Reload size={14} flip />
							Reset
						</button>
					{/if}
					<button type="button" class="done slug-mid" onclick={() => onclose(true)}>Done</button>
				</div>
			</header>

			<div class="controls">
				<div class="search-wrap">
					<input
						class="search"
						type="text"
						bind:value={search}
						{placeholder}
						aria-label="Filter {title}"
						{@attach focusOnOpen(title)}
					/>
					{#if search}
						<button
							type="button"
							class="clear"
							aria-label="Clear {title} search"
							onclick={() => (search = '')}
						>
							<span class="clear-icon"><PlusMinus size={18} /></span>
						</button>
					{/if}
				</div>

				{#if selected.length}
					<ul class="chips" aria-label="Selected {title}">
						{#each selected as item (item)}
							<li>
								<button
									type="button"
									class="chip"
									aria-label="Remove {item}"
									onclick={() => onselect(item)}
								>
									<span>{item}</span>
									<span class="remove" aria-hidden="true">×</span>
								</button>
							</li>
						{/each}
					</ul>
				{/if}

				<nav class="az" aria-label="Jump to letter">
					{#each indexLetters as letter (letter)}
						{@const enabled = available.has(letter)}
						<button
							type="button"
							class={['letter slug-mid', { active: activeLetter === letter && enabled }]}
							disabled={!enabled}
							onclick={() => jumpTo(letter)}
						>
							{letter}
						</button>
					{/each}
				</nav>
			</div>

			<div class="body" {@attach trackScroller}>
				{#if groups.length}
					{#each groups as group (group.letter)}
						<section class="group" data-letter={group.letter}>
							<h3 class="group-title all-caps-serif" tabindex="-1">{group.letter}</h3>
							<div class="group-items">
								{#each group.items as item (item)}
									<CheckboxRow
										label={item}
										checked={selectedSet.has(item)}
										onchange={() => onselect(item)}
									/>
								{/each}
							</div>
						</section>
					{/each}
				{:else}
					<p class="empty">No {title.toLowerCase()} matches “{search.trim()}”.</p>
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	.stage {
		position: fixed;
		top: 12px; /* matches top of --page-margin so drawer aligns with rail and grid rules */
		bottom: 0;
		left: calc(var(--page-gutter) + var(--filter-width));
		right: var(--page-gutter);
		z-index: 15;
		overflow: hidden;
		pointer-events: none;
	}

	.scrim {
		position: absolute;
		inset: 0;
		background: color-mix(in srgb, var(--color-ink) 22%, transparent);
		pointer-events: auto;
	}

	.drawer {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
		width: min(720px, 100%);
		display: flex;
		flex-direction: column;
		background: var(--color-bg);
		border-right: var(--border-width) solid var(--color-ink);
		box-shadow: var(--shadow-menu);
		pointer-events: auto;
		container-type: inline-size;
	}

	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		padding: 20px 24px 14px;
		border-bottom: var(--border-width) solid var(--color-ink);
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.actions {
		display: flex;
		align-items: center;
		gap: 18px;
		flex: none;
	}

	.reset {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--color-gray-warm);
	}

	.reset:hover {
		color: var(--color-ink);
	}

	.done {
		padding: 4px 10px;
		border: var(--border-width) solid var(--color-ink);
		color: var(--color-ink);
	}

	.done:hover {
		background: var(--color-ink);
		color: var(--color-bg);
	}

	.controls {
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 14px 24px 12px;
		border-bottom: var(--border-width) solid var(--color-ink);
	}

	.search-wrap {
		position: relative;
	}

	.search {
		appearance: none;
		width: 100%;
		height: 36px;
		border: var(--border-width) solid var(--color-ink);
		border-radius: 0;
		background: var(--color-paper);
		padding: 0 58px 0 10px;
		font-size: 14px;
		font-weight: 300;
	}

	.search::placeholder {
		color: var(--color-gray-warm-lighter);
	}

	.clear {
		position: absolute;
		top: var(--border-width);
		right: var(--border-width);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: calc(36px - 2 * var(--border-width));
		height: calc(36px - 2 * var(--border-width));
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

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		max-height: 76px;
		overflow-y: auto;
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 3px 8px;
		background: var(--color-ink);
		color: var(--color-bg);
		font-size: 13px;
		font-weight: 400;
		line-height: 1.25;
	}

	.chip:hover {
		background: var(--color-teal);
		color: var(--color-ink);
	}

	.remove {
		font-size: 15px;
		line-height: 1;
	}

	.az {
		display: flex;
		flex-wrap: wrap;
		gap: 1px;
	}

	.letter {
		min-width: 22px;
		height: 26px;
		padding: 0 3px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--color-ink);
	}

	.letter:hover:not(:disabled),
	.letter.active {
		background: var(--color-ink);
		color: var(--color-bg);
	}

	.letter:disabled {
		color: var(--color-gray-warm-lighter);
		opacity: 0.45;
		cursor: default;
	}

	.body {
		position: relative;
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 16px 24px 40px;
	}

	.group {
		padding-bottom: 22px;
	}

	.group-title {
		padding-bottom: 6px;
		margin-bottom: 10px;
		border-bottom: 1px solid var(--color-gray-warm-lighter);
		color: var(--color-ink);
	}

	.group-items {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 8px 20px;
	}

	@container (min-width: 500px) {
		.group-items {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	.empty {
		padding: 32px 0;
		color: var(--color-gray-warm);
		font-size: 15px;
	}
</style>
