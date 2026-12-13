<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade, slide } from 'svelte/transition';
	import { isMobile } from '$lib/viewport';
	import Button from '../Button.svelte';
	import Caret from '../Icons/Caret.svelte';
	import Reload from '../Icons/Reload.svelte';

	const SLIDE_MS = 150;
	const SHEET_MS = 250;

	let {
		title,
		startsOpen = true,
		count = 0,
		sheetOpen = $bindable(false),
		onreset,
		before,
		children
	}: {
		title: string;
		startsOpen?: boolean;
		count?: number; // selections, shown on the mobile pill
		sheetOpen?: boolean;
		onreset?: () => void;
		before?: Snippet;
		children?: Snippet;
	} = $props();

	// svelte-ignore state_referenced_locally
	let open = $state(startsOpen); // desktop accordion; initial only, remounts to reset
	let trigger: HTMLButtonElement | undefined;

	$effect(() => {
		if (!isMobile.current) sheetOpen = false;
	});

	const sheetDuration = $derived(prefersReducedMotion.current ? 0 : SHEET_MS);

	$effect(() => {
		if (!sheetOpen) return;
		const prev = document.documentElement.style.overflow;
		document.documentElement.style.overflow = 'hidden'; // blocks iOS background scroll on short sheets
		return () => {
			document.documentElement.style.overflow = prev;
		};
	});

	function slideUp(_node: HTMLElement, { duration = SHEET_MS }: { duration?: number } = {}) {
		return {
			duration,
			easing: cubicOut,
			css: (t: number) => `transform: translateY(${(1 - t) * 100}%)`
		};
	}

	function mountToBody(node: HTMLElement) {
		document.body.appendChild(node);
		return () => {
			if (node.parentNode === document.body) node.remove();
		};
	}

	function closeSheet(restoreFocus = false) {
		sheetOpen = false;
		if (restoreFocus && trigger?.isConnected) trigger.focus();
	}

	function onKey(event: KeyboardEvent) {
		if (!sheetOpen) return;
		if (event.key === 'Escape') {
			event.stopPropagation();
			closeSheet(true);
		}
	}
</script>

<svelte:window onkeydown={onKey} />

{#snippet body()}
	{#if before}
		{@render before()}
	{/if}
	{#if isMobile.current && onreset}
		<button type="button" class="reset slug" onclick={onreset}>
			<Reload size={14} flip />
			Reset
		</button>
	{/if}
	{#if children}
		{@render children()}
	{/if}
	{#if !isMobile.current && onreset}
		<button type="button" class="reset slug" onclick={onreset}>
			<Reload size={14} flip />
			Reset
		</button>
	{/if}
{/snippet}

<section class="section" class:open class:active={count > 0}>
	<button
		bind:this={trigger}
		class="submenu-title"
		type="button"
		aria-expanded={isMobile.current ? sheetOpen : open}
		aria-haspopup={isMobile.current ? 'dialog' : undefined}
		onclick={() => {
			if (isMobile.current) sheetOpen = !sheetOpen;
			else open = !open;
		}}
	>
		<span class="title all-caps-serif">{title}</span>
		<span class="caret" class:closed={!open}>
			<Caret size={24} />
		</span>
	</button>
	{#if isMobile.current}
		<div class="sheet-portal" {@attach mountToBody}>
			{#if sheetOpen}
				<div
					class="sheet-scrim"
					role="presentation"
					transition:fade={{ duration: sheetDuration }}
					onclick={() => closeSheet(false)}
				></div>
				<div
					class="sheet"
					role="dialog"
					aria-modal="true"
					aria-label={title}
					transition:slideUp={{ duration: sheetDuration }}
				>
					<div class="sheet-head">
						<span class="all-caps-serif">{title}</span>
						<Button variant="outline-dark" onclick={() => closeSheet(true)}>
							Done
						</Button>
					</div>
					{@render body()}
				</div>
			{/if}
		</div>
	{:else if open}
		<div class="list" transition:slide={{ duration: SLIDE_MS }}>
			{@render body()}
		</div>
	{/if}
</section>

<style>
	.section {
		width: 100%;
		border-top: var(--border-width) solid var(--color-ink);
		padding: 18px var(--filter-inset);
	}

	.submenu-title {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		text-align: left;
	}
	.caret {
		display: flex;
		/* Asset points up; expanded = down, collapsed = right. */
		transform: rotate(180deg);
		transition: transform 0.15s ease;
	}

	.caret.closed {
		transform: rotate(90deg);
	}

	.list {
		display: flex;
		flex-direction: column;
		padding-top: 12px;
	}

	.reset {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		align-self: flex-start;
		margin-top: 8px;
		margin-left: 1px; /* centers the 14px icon under the 16px checkbox column */
		color: var(--color-gray-warm);
	}

	.reset:hover {
		color: var(--color-ink);
	}

	/* bottom sheet; only rendered on mobile */
	.sheet-portal {
		position: fixed;
		inset: 0;
		z-index: 40;
		pointer-events: none;
	}

	.sheet-scrim {
		position: absolute;
		inset: 0;
		background: color-mix(in srgb, var(--color-ink) 30%, transparent);
		touch-action: none;
		pointer-events: auto;
	}

	.sheet {
		position: absolute;
		inset: auto 0 0;
		display: flex;
		flex-direction: column;
		width: 100%;
		max-height: 75dvh;
		padding: 0 var(--page-gutter) calc(32px + env(safe-area-inset-bottom));
		border-top: var(--border-width) solid var(--color-ink);
		background: var(--color-bg);
		color: var(--color-ink);
		overflow-x: hidden;
		overflow-y: auto;
		overscroll-behavior: contain; /* stops the page scrolling behind it */
		pointer-events: auto;
	}

	.sheet-head {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 18px 0 14px;
		background: var(--color-bg);
	}

	@media (max-width: 800px) {
		.section {
			flex: none;
			width: auto;
			border-top: 0;
			padding: 0;
		}

		.submenu-title {
			gap: 6px;
			height: 36px;
			padding: 0 12px;
			border: 0;
			background: color-mix(in srgb, var(--color-ink) 7%, var(--color-bg));
			white-space: nowrap;
		}

		.title {
			font-size: 14px;
		}

		.active .submenu-title {
			background: var(--color-ink);
			color: var(--color-bg);
		}

		.caret {
			display: none; /* the sheet opens from the bottom, not from the pill */
		}

		.list {
			display: none; /* server render, before the sheet takes over */
		}

		.reset {
			margin-top: 0;
			margin-bottom: 6px;
			padding-block: 6px;
		}
	}
</style>
