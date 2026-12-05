<script lang="ts">
	import { dev } from '$app/environment';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { cubicOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { slide } from 'svelte/transition';
	import { archiveHref } from '$lib/archive-return.svelte';
	import { isLocked, toggleLockedPreview } from '$lib/locked.svelte';
	import Button from '../Button.svelte';
	import Burger from '../Icons/Burger.svelte';
	import Heart from '../Icons/Heart.svelte';

	const MENU_MS = 300;
	const MARK = 18; // icon height; its width is 3/4 of this
	const HEART = 16;

	let menuOpen = $state(false);
	let pointerOver = false; // mouse is inside the button or the open panel

	const menuDuration = $derived(prefersReducedMotion.current ? 0 : MENU_MS);

	const internalLinks = [
		{ href: '/', label: 'The Archive' },
		{ href: '/about', label: 'about the archive' }
		// { href: '/membership', label: 'membership' },
		// { href: '/competition', label: 'competition' },
		// { href: '/challenge', label: 'snd challenge' },
		// { href: '/', label: 'archive' }
	] as const;
	const externalLinks = [{ href: 'https://www.snd.org', label: 'snd.org' }] as const;

	const menuLinks = $derived(internalLinks.filter((link) => link.href !== page.url.pathname));
	const showBack = $derived(
		page.url.pathname === '/favorites' || page.url.pathname === '/about'
	);

	function hoverOpen(event: PointerEvent) {
		if (event.pointerType !== 'mouse') return;
		pointerOver = true;
		menuOpen = true;
	}

	function hoverClose(event: PointerEvent) {
		if (event.pointerType !== 'mouse') return;
		pointerOver = false;
		menuOpen = false;
	}

	// A mouse click lands while the pointer is already over the button, so hover owns it.
	function toggleMenu(event: MouseEvent) {
		if (pointerOver && event.detail > 0) return;
		menuOpen = !menuOpen;
	}

	function closeIfFocusLeft(event: FocusEvent) {
		const next = event.relatedTarget;
		const root = event.currentTarget;
		if (next instanceof Node && root instanceof Node && root.contains(next)) return;
		if (pointerOver) return;
		menuOpen = false;
	}

	function closeIfOutside(event: MouseEvent) {
		const target = event.target;
		if (target instanceof Element && target.closest('[data-menu-root]')) return;
		menuOpen = false;
	}

	function onEscape(event: KeyboardEvent) {
		if (event.key === 'Escape') menuOpen = false;
	}
</script>

<svelte:window onclick={closeIfOutside} onkeydown={onEscape} />

<header class="header slug-bold">
	<div class="bar">
		<div
			class="left"
			role="group"
			aria-label="Site menu"
			data-menu-root
			onpointerenter={hoverOpen}
			onpointerleave={hoverClose}
			onfocusout={closeIfFocusLeft}
		>
			<button
				class="menu-btn"
				class:open={menuOpen}
				type="button"
				aria-expanded={menuOpen}
				aria-controls="site-menu"
				onclick={toggleMenu}
				style:--mark="{MARK}px"
			>
				<span class="mark">
					<Burger size={MARK} collapsed={!menuOpen} />
				</span>
				MENU
			</button>
			{#if menuOpen}
				<nav
					id="site-menu"
					class="dropdown"
					aria-label="Site"
					transition:slide={{ duration: menuDuration, easing: cubicOut }}
				>
					{#each menuLinks as link (link.href)}
						<a
							href={resolve(link.href)}
							aria-current={page.url.pathname === link.href ? 'page' : undefined}
							onclick={() => (menuOpen = false)}>{link.label}</a
						>
					{/each}
					{#each externalLinks as link (link.href)}
						<!-- External site; resolve() only accepts app routes. -->
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
						<a href={link.href} onclick={() => (menuOpen = false)}>{link.label}</a>
					{/each}
				</nav>
			{/if}
		</div>

		<!-- External site; resolve() only accepts app routes. -->
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
		<a
			class="logo"
			href="https://www.snd.org"
			target="_blank"
			rel="noopener noreferrer"
			aria-label="SND website"
		>
			<img src="/assets/logo.png" alt="snd" width="86" height="31" />
		</a>

		<nav class="right">
			{#if showBack}
				<Button
					variant="menu"
					animation="arrow-left"
					href="{resolve('/')}{archiveHref().slice(1)}"
				>
					Back <span class="long">to the archive</span>
				</Button>
			{:else}
				<a class="nav-link" href={resolve('/favorites')} style:--icon="{HEART}px">
					Favorites
					<span class="icon heart"><Heart size={HEART} filled /></span>
				</a>
			{/if}
			<!-- <a class="nav-link" href={resolve('/account')}>account</a> -->
		</nav>
	</div>

	<!-- <button class="theme" type="button" onclick={cycleTheme}>
		new theme
		<Icon name="shuffle" width={20} height={14} />
	</button> -->
	<!-- {#if dev}
		<button
			class="theme"
			type="button"
			aria-pressed={isLocked()}
			title="Preview the logged-out archive. This control is only in local dev."
			onclick={toggleLockedPreview}
		>
			{isLocked() ? 'locked view on' : 'locked view'}
		</button>
	{/if} -->
</header>

<style>
	.header {
		--menu-ms: 300ms;
		--menu-ease: cubic-bezier(0.33, 1, 0.68, 1); /* matches cubicOut on the panel */
		--gap: 5px; /* between word and icon */
		--pad: 8px; /* chip padding beside the word */
		--pad-y: 5px; /* chip padding above caps and below baseline */
		--bar-pad: 6px; /* space between the chips and the bottom rule */
		position: sticky;
		top: 0;
		z-index: 20;
		background: var(--color-bg);
		border-bottom: var(--border-width) solid var(--color-ink);
	}

	.bar {
		display: grid;
		grid-template-columns: 1fr auto 1fr; /* logo stays centered whatever the side links do */
		align-items: end;
		height: var(--header-height);
		max-width: var(--page-max);
		margin: 0 auto;
		padding: 0 var(--page-gutter) var(--bar-pad);
	}

	.left,
	.right {
		height: min-content;
		display: flex;
		gap: 13px;
		position: relative;
	}

	.right {
		justify-self: end;
	}

	.menu-btn {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0;
		padding: var(--pad-y) var(--pad) var(--pad-y) 0;
		line-height: 1; /* equal space above caps and below baseline */
		color: var(--color-ink);
		background-color: transparent;
		white-space: nowrap;
		transition:
			gap var(--menu-ms) var(--menu-ease),
			padding-left var(--menu-ms) var(--menu-ease),
			background-color var(--menu-ms) var(--menu-ease),
			color var(--menu-ms) var(--menu-ease);
	}

	.menu-btn::after {
		content: ''; /* bridge from the chip down to the panel; fades with the chip */
		position: absolute;
		top: 100%;
		left: 0;
		right: 0;
		height: var(--bar-pad);
		background-color: inherit;
	}

	.mark {
		display: flex;
		justify-content: center;
		align-items: center;
		width: 0;
		height: 1lh; /* icon overflows a little so the chip stays one line tall, same as FAVORITES */
		overflow: hidden;
		transition: width var(--menu-ms) var(--menu-ease);
	}

	.menu-btn.open {
		gap: var(--gap);
		padding-left: var(--pad); /* match the right padding once the icon shows */
		background-color: var(--color-ink);
		color: var(--color-bg);
	}

	.menu-btn.open .mark {
		width: calc(var(--mark) * 0.75);
	}

	.nav-link {
		--heart-fill: currentColor; /* solid, same color as the word */
		display: inline-flex;
		align-items: center;
		gap: 0;
		padding: var(--pad-y) 0;
		margin-left: calc(
			var(--icon) + var(--gap) + 2 * var(--pad)
		); /* room for the icon, held so the word doesn't shift */
		line-height: 1;
		color: var(--color-ink);
		background-color: transparent;
		transition:
			gap var(--menu-ms) var(--menu-ease),
			padding-inline var(--menu-ms) var(--menu-ease),
			margin-left var(--menu-ms) var(--menu-ease),
			background-color var(--menu-ms) var(--menu-ease),
			color var(--menu-ms) var(--menu-ease);
	}

	.icon {
		display: flex;
		justify-content: center;
		width: 0;
		overflow: hidden;
		transition: width var(--menu-ms) var(--menu-ease);
	}

	.icon :global(svg) {
		transform: scale(0);
		transition: transform var(--menu-ms) var(--menu-ease);
	}

	.icon.heart {
		overflow: visible; /* lets the heart overshoot past its slot as it pops in */
	}

	.icon.heart :global(svg) {
		--heart-pop-ease: linear(
			0,
			0.35 12%,
			0.92 26%,
			1.24 40%,
			1.3 48%,
			1.22 57%,
			1.02 70%,
			0.95 79%,
			0.99 90%,
			1 100%
		);
		opacity: 0;
		transition:
			transform 200ms var(--menu-ease),
			opacity 160ms ease-out;
	}

	.nav-link:hover,
	.nav-link:focus-visible {
		gap: var(--gap);
		padding-inline: var(--pad);
		margin-left: 0;
		background-color: var(--color-ink);
		color: var(--color-bg);
	}

	.nav-link:hover .icon,
	.nav-link:focus-visible .icon {
		width: var(--icon);
	}

	.nav-link:hover :global(svg),
	.nav-link:focus-visible :global(svg) {
		transform: scale(1);
	}

	.nav-link:hover .icon.heart :global(svg),
	.nav-link:focus-visible .icon.heart :global(svg) {
		opacity: 1;
		transition:
			transform 500ms var(--heart-pop-ease) 50ms,
			opacity 120ms ease-out 50ms;
	}

	@media (prefers-reduced-motion: reduce) {
		.menu-btn,
		.mark,
		.nav-link,
		.icon,
		.icon :global(svg),
		.nav-link:hover .icon.heart :global(svg),
		.nav-link:focus-visible .icon.heart :global(svg) {
			transition: none;
		}
	}

	.logo {
		display: flex;
		justify-content: center;
		margin-bottom: calc(var(--pad-y) + 1px); /* sits "snd" on the MENU / FAVORITES baseline */
		filter: brightness(0);
	}

	.logo img {
		width: auto;
		height: 28px;
		object-fit: contain;
	}

	.dropdown {
		position: absolute;
		top: calc(100% + var(--bar-pad)); /* top edge meets the bottom rule */
		left: 0;
		width: var(--filter-width);
		background: var(--color-ink);
		border: var(--border-width) solid var(--color-ink);
		padding: 35px 20px;
		display: flex;
		flex-direction: column;
		gap: 37px;
		z-index: 30;
	}

	.dropdown a {
		font-family: var(--font-serif);
		font-size: 17px;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--color-bg);
	}

	.dropdown a:hover,
	.dropdown a[aria-current='page'] {
		color: var(--color-accent);
	}

	.theme {
		position: absolute;
		top: var(--header-height);
		left: calc(var(--page-gutter) + 182px);
		display: inline-flex;
		align-items: center;
		gap: 8px;
		background: var(--color-chip);
		padding: 4px 6px;
		font-size: 14px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		z-index: 5;
	}

	.theme[aria-pressed='true'] {
		background: var(--color-ink);
		color: var(--color-bg);
	}

	@media (max-width: 900px) {
		.theme {
			left: var(--page-gutter);
		}
	}

	@media (max-width: 800px) {
		.long {
			display: none; /* full label runs into the logo */
		}
	}
</style>
