<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { archiveHref } from '$lib/archive-return.svelte';
	import Button from '$lib/components/Button.svelte';
	import AwardFlag from '$lib/components/Grid/AwardFlag.svelte';
	import Bluesky from '$lib/components/Icons/Bluesky.svelte';
	import Heart from '$lib/components/Icons/Heart.svelte';
	import LinkedIn from '$lib/components/Icons/LinkedIn.svelte';
	import Share from '$lib/components/Icons/Share.svelte';
	import X from '$lib/components/Icons/X.svelte';
	import { isFavorite, toggleFavorite } from '$lib/favorites.svelte';
	import { onDestroy } from 'svelte';
	import type { PageProps } from './$types';

	const COPIED_MS = 2000;
	const SHARE_TEXT = 'Check out this award winning piece on the SND Archive:'; // pre-filled text for LinkedIn, Bluesky, X

	let { data }: PageProps = $props();

	let slide = $state(0); // image in view in the mobile carousel
	let copied = $state(false);
	let fromArchive = false; // opened from the grid in this tab
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;

	afterNavigate(({ from }) => {
		fromArchive = from?.url.pathname === '/';
		slide = 0;
	});

	onDestroy(() => clearTimeout(copiedTimer));

	// history back keeps the grid's scroll position; a fresh link starts at the top
	function back(event: MouseEvent) {
		if (!fromArchive) return;
		event.preventDefault();
		history.back();
	}

	const entry = $derived(data.entry);
	const favorited = $derived(isFavorite(entry.id));
	const creditLine = $derived(
		entry.credits
			.map((credit) => (credit.role ? `${credit.name}, ${credit.role}` : credit.name))
			.join('; ')
	);

	const entryUrl = $derived(page.url.origin + page.url.pathname);
	const ogTitle = $derived(`${entry.title} — ${entry.publication}`);
	const ogDescription = $derived(
		[entry.year, entry.award, entry.category].filter(Boolean).join(' · ')
	);
	const ogImage = $derived.by(() => {
		const src = entry.images[0] || entry.thumbnail;
		return src ? new URL(src, page.url.origin).href : '';
	});
	const shareBody = $derived(`${SHARE_TEXT}\n${entryUrl}`);
	const linkedinHref = $derived(
		`https://www.linkedin.com/feed/?shareActive=true&text=${encodeURIComponent(shareBody)}`
	);
	const blueskyHref = $derived(
		`https://bsky.app/intent/compose?text=${encodeURIComponent(shareBody)}`
	);
	const xHref = $derived(`https://x.com/intent/tweet?text=${encodeURIComponent(shareBody)}`);

	function fitImage(node: HTMLElement) {
		if (!(node instanceof HTMLImageElement)) return;
		const apply = () => {
			if (!node.naturalHeight) return;
			node.style.setProperty('--ratio', String(node.naturalWidth / node.naturalHeight)); // width ÷ height of the file
		};
		apply();
		node.addEventListener('load', apply);
		return () => node.removeEventListener('load', apply);
	}

	async function copyLink() {
		try {
			await navigator.clipboard.writeText(entryUrl);
			copied = true;
			clearTimeout(copiedTimer);
			copiedTimer = setTimeout(() => {
				copied = false;
			}, COPIED_MS);
		} catch {
			// clipboard blocked or unavailable
		}
	}
</script>

<svelte:head>
	<title>{entry.title} — the Archive</title>
	<meta name="description" content={ogDescription} />
	<meta property="og:type" content="article" />
	<meta property="og:site_name" content="SND Archive" />
	<meta property="og:title" content={ogTitle} />
	<meta property="og:description" content={ogDescription} />
	<meta property="og:url" content={entryUrl} />
	{#if ogImage}
		<meta property="og:image" content={ogImage} />
	{/if}
	<meta name="twitter:card" content={ogImage ? 'summary_large_image' : 'summary'} />
	<meta name="twitter:title" content={ogTitle} />
	<meta name="twitter:description" content={ogDescription} />
	{#if ogImage}
		<meta name="twitter:image" content={ogImage} />
	{/if}
</svelte:head>

<article class="page">
	<aside class="side-panel">
		<!-- <nav class="crumb" aria-label="Breadcrumb">
			<Button
				variant="filled-dark"
				animation="arrow-left"
				href="{resolve('/')}{archiveHref().slice(1)}"
				onclick={back}
			>
				Back to the archive
			</Button>
		</nav> -->
		<p class="year slug">{entry.year}</p>
		<AwardFlag award={entry.award} facing="right" />
		<!-- need to figure out how else to handle multiple award winners! -->
		<!-- {#if entry.awards.length > 1}
			<p class="also">{entry.awards.filter((item) => item !== entry.award).join(' · ')}</p>
		{/if} -->
		<h1>{entry.publication}</h1>
		<p class="work-title">{entry.title}</p>

		<dl>
			<div>
				<dt class="slug">Category</dt>
				<dd>
					{entry.category}{#if entry.subcategory}&nbsp;> {entry.subcategory}{/if}
				</dd>
			</div>
			<div>
				<dt class="slug">platform</dt>
				<dd>{entry.platform}</dd>
			</div>
			{#if entry.discipline}
				<div>
					<dt class="slug">Design discipline</dt>
					<dd>{entry.discipline}</dd>
				</div>
			{/if}
			{#if entry.topic}
				<div>
					<dt class="slug">Topic</dt>
					<dd>{entry.topic}</dd>
				</div>
			{/if}
			{#if creditLine}
				<div>
					<dt class="slug">Credits</dt>
					<dd>{creditLine}</dd>
				</div>
			{/if}
			{#if entry.citation} 
				<div>
					<dt class="slug">Judge's comments</dt>
					<dd>{entry.citation}</dd>
				</div>
			{/if}
			{#if entry.description}
				<div>
					<dt class="slug">Description</dt>
					<dd>{entry.description}</dd>
				</div>
			{/if}
			{#if entry.links.length > 0}
				<div class="links">
					<!-- <dt class="slug">Links</dt> -->
					{#each entry.links as link, index (link)}
						<dd>
							<a class="slug out" href={link} target="_blank" rel="noopener noreferrer"
								>Link{entry.links.length > 1 ? ` ${index + 1}` : ''}</a
							>
						</dd>
						{#if index < entry.links.length - 1}&nbsp;&bull;&nbsp;{/if}
					{/each}
				</div>
			{/if}
		</dl>

		<nav class="crumb" aria-label="Breadcrumb">
			<Button
				variant="filled-dark"
				animation="arrow-left"
				href="{resolve('/')}{archiveHref().slice(1)}"
				onclick={back}
			>
				Back to the archive
			</Button>
		</nav>

		<div class="share">
			<button
				type="button"
				class="action"
				aria-label={favorited ? 'Remove favorite' : 'Favorite'}
				aria-pressed={favorited}
				onclick={() => toggleFavorite(entry.id)}
			>
				<Heart size={24} filled={favorited} />
			</button>
			<button
				type="button"
				class={['action', { copied }]}
				aria-label={copied ? 'Copied' : 'Share link'}
				onclick={copyLink}
			>
				<Share />
				<span class="tip slug-bold" aria-hidden="true">
					<span class="flip-slot">
						<span class="flip-line front">Share link</span>
						<span class="flip-line back">Copied</span>
					</span>
				</span>
			</button>
			<!-- External share composers; resolve() only accepts app routes. -->
			<!-- eslint-disable svelte/no-navigation-without-resolve -->
			<a
				class="action"
				href={linkedinHref}
				target="_blank"
				rel="noopener noreferrer"
				aria-label="Share on LinkedIn"
			>
				<LinkedIn />
				<span class="tip slug-bold" aria-hidden="true">LinkedIn</span>
			</a>
			<a
				class="action"
				href={blueskyHref}
				target="_blank"
				rel="noopener noreferrer"
				aria-label="Share on Bluesky"
			>
				<Bluesky />
				<span class="tip slug-bold" aria-hidden="true">Bluesky</span>
			</a>
			<a
				class="action"
				href={xHref}
				target="_blank"
				rel="noopener noreferrer"
				aria-label="Share on X"
			>
				<X />
				<span class="tip slug-bold" aria-hidden="true">X</span>
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
			<span class="sr-only" aria-live="polite">{copied ? 'Link copied' : ''}</span>
		</div>
	</aside>

	<section
		class="gallery"
		aria-label={entry.title}
		onscroll={(event) => {
			const width = event.currentTarget.clientWidth;
			if (!width) return;
			const index = Math.round(event.currentTarget.scrollLeft / width);
			slide = Math.min(Math.max(index, 0), entry.images.length - 1);
		}}
	>
		{#each entry.images as image, index (image + index)}
			<div class="slide">
				<img
					class="fit"
					src={image}
					alt="{entry.title}, image {index + 1}"
					{@attach fitImage}
					onerror={(event) => {
						if (event.currentTarget instanceof HTMLImageElement) event.currentTarget.hidden = true;
					}}
				/>
			</div>
		{/each}
	</section>
	{#if entry.images.length > 1}
		<div class="dots" aria-hidden="true">
			{#each entry.images as image, index (image + index)}
				<span class={{ on: index === slide }}></span>
			{/each}
		</div>
	{/if}
</article>

<style>
	.page {
		--panel-bottom: 64px; /* breathing room under the last item in each panel */
		display: grid;
		grid-template-columns: minmax(280px, 430px) minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr);
		height: calc(100dvh - var(--header-height) - var(--border-width));
		max-width: var(--page-max);
		margin: 0 auto;
		padding: var(--page-margin);
		overflow: hidden;
		contain: paint;
	}

	.side-panel {
		border-left: var(--border-width) solid var(--color-ink);
		border-right: var(--border-width) solid var(--color-ink);
		padding: 28px calc(var(--filter-inset) * 2) var(--panel-bottom);
		min-height: 0;
		overflow-y: auto;
	}
	.crumb {
		margin: 36px 0 0;
	}

	.links dd {
		width: max-content;
		display: inline-block;
	}

	.out {
		text-decoration: underline;
		text-underline-offset: 0.2em;
		font-weight: 400;
	}

	.year {
		margin-bottom: 8px;
	}

	h1 {
		font-family: var(--font-serif-bold);
		font-size: 28px;
		line-height: 1.15;
		font-weight: 400;
		margin: 16px 0 8px;
	}

	.work-title {
		font-family: var(--font-serif-light);
		font-weight: 400;
		font-size: 16px;
		margin-bottom: 36px;
	}

	dl {
		display: flex;
		flex-direction: column;
		gap: 30px;
		margin: 0;
	}

	dt {
		margin-bottom: 3px;
		color: var(--color-gray-warm);
	}

	dd {
		margin: 0;
		font-family: var(--font-serif-light);
		font-weight: 400;
		font-size: 15px;
		max-width: 330px;
	}

	.share {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-top: 24px;
	}

	.action {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 4px;
	}

	.action:not([aria-pressed='true']):focus-visible {
		color: var(--color-teal-darker);
	}

	.tip {
		--flip-ease: cubic-bezier(0.21, 1, 0.34, 1);
		--flip-ms: 0.45s;
		position: absolute;
		bottom: calc(100% + 4px);
		left: 50%;
		transform: translate(-50%, 3px);
		color: var(--color-ink);
		font-size: 12px;
		line-height: 1.15;
		white-space: nowrap;
		opacity: 0;
		pointer-events: none;
		transition:
			opacity 0.15s ease,
			transform 0.15s ease;
	}

	.action:focus-visible .tip,
	.action.copied .tip {
		opacity: 1;
		transform: translate(-50%, 0);
	}

	@media (hover: hover) and (pointer: fine) {
		.action:not([aria-pressed='true']):hover {
			color: var(--color-teal-darker);
		}

		.action:hover .tip {
			opacity: 1;
			transform: translate(-50%, 0);
		}
	}

	.flip-slot {
		display: inline-grid;
		overflow: hidden;
	}

	.flip-line {
		grid-area: 1 / 1;
		justify-self: center;
		transition: transform var(--flip-ms) var(--flip-ease);
	}

	.flip-line.back {
		transform: translateY(130%);
	}

	.action.copied .flip-line.front {
		transform: translateY(-130%);
	}

	.action.copied .flip-line.back {
		transform: translateY(0);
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

	@media (prefers-reduced-motion: reduce) {
		.tip,
		.flip-line {
			transition: none;
		}
	}

	.gallery {
		padding: 28px calc(var(--filter-inset) * 2) var(--panel-bottom);
		border-right: var(--border-width) solid var(--color-ink);
		display: flex;
		flex-direction: column;
		/* justify-content: safe center; */
		gap: 24px;
		min-height: 0;
		overflow-y: auto;
		scrollbar-width: none; /* this pane scrolls without a bar */
		container-type: size; /* 100cqw / 100cqh are this pane, inside the padding */
	}

	.gallery::-webkit-scrollbar {
		display: none;
	}

	.gallery img {
		width: auto;
		height: auto;
		max-width: 100%;
		max-height: 100%;
		align-self: center;
		flex: none;
		border: var(--border-width) solid var(--color-ink);
		background: var(--color-paper);
	}

	.gallery img.fit {
		width: min(
			100cqw,
			calc((100cqh - 2 * var(--border-width)) * var(--ratio) + 2 * var(--border-width))
		); /* full width, or the width that fills the height, border included */
		max-width: 100cqw;
		max-height: 100cqh;
	}

	.slide {
		display: contents; /* a carousel cell on mobile only */
	}

	.dots {
		display: none;
	}

	@media (max-width: 800px) {
		.page {
			display: flex;
			flex-direction: column;
			align-items: flex-start;
			height: auto;
			overflow: visible;
			contain: none;
			padding-bottom: 64px;
		}

		.side-panel {
			display: contents; /* drops the rules; its children join the page column */
		}

		.crumb {
			margin: 32px 0 0;
		}

		.gallery {
			order: -1;
			align-self: stretch;
			flex-direction: row;
			justify-content: flex-start;
			gap: 0;
			margin: 0 calc(-1 * var(--page-gutter)) 24px; /* swipes edge to edge */
			padding: 0;
			border-right: 0;
			overflow: auto hidden;
			overscroll-behavior-x: contain;
			scroll-snap-type: x mandatory;
			container-type: normal;
		}

		.slide {
			display: flex;
			flex: 0 0 100%;
			align-items: center;
			justify-content: center;
			padding-inline: var(--page-gutter);
			scroll-snap-align: start;
			scroll-snap-stop: always; /* one image per swipe */
		}

		.gallery img,
		.gallery img.fit {
			width: auto;
			max-width: 100%;
			max-height: 70svh;
		}

		.dots {
			order: -1;
			align-self: center;
			display: flex;
			gap: 8px;
			margin: -8px 0 24px;
		}

		.dots span {
			width: 7px;
			height: 7px;
			border: var(--border-width) solid var(--color-ink);
			border-radius: 50%;
		}

		.dots .on {
			background: var(--color-ink);
		}

		dd {
			max-width: none;
		}
	}
</style>
