<script lang="ts">
	import type { Snippet } from 'svelte';
	import ArrowNarrowLeft from './Icons/ArrowNarrowLeft.svelte';

	const ARROW = 18;
	const MENU_ARROW = 16; // matches header MENU / FAVORITES 16px line height
	const TRAIL = [3, 2, 1, 0] as const; // stacked layers for glide-over motion trail

	let {
		variant = 'filled-dark',
		animation = 'none',
		href,
		type = 'button',
		class: className = '',
		onclick,
		popovertarget,
		popovertargetaction,
		disabled,
		target,
		rel,
		'aria-label': ariaLabel,
		children
	}: {
		variant?: 'filled-dark' | 'outline-dark' | 'menu';
		animation?: 'none' | 'arrow-left';
		href?: string;
		type?: 'button' | 'submit' | 'reset';
		class?: string;
		onclick?: (event: MouseEvent) => void;
		popovertarget?: string;
		popovertargetaction?: 'hide' | 'show' | 'toggle';
		disabled?: boolean;
		target?: string;
		rel?: string;
		'aria-label'?: string;
		children: Snippet;
	} = $props();

	const arrowSize = $derived(variant === 'menu' ? MENU_ARROW : ARROW);
	const typeClass = $derived(variant === 'menu' ? 'slug-bold' : 'slug-bold-sm');
</script>

{#snippet content()}
	<span class="bg" aria-hidden="true"></span>
	<span class="inner">
		{#if animation === 'arrow-left'}
			<span class="arrow lead" aria-hidden="true">
				{#each TRAIL as index (index)}
					<span class="arrow-layer" style:--index={index}>
						<ArrowNarrowLeft size={arrowSize} strokeWidth={index === 3 ? 2.25 : 1.75} />
					</span>
				{/each}
			</span>
		{/if}
		<span class="label">{@render children()}</span>
		{#if animation === 'arrow-left'}
			<span class="arrow trail" aria-hidden="true">
				{#each TRAIL as index (index)}
					<span class="arrow-layer" style:--index={index}>
						<ArrowNarrowLeft size={arrowSize} strokeWidth={index === 3 ? 2.25 : 1.75} />
					</span>
				{/each}
			</span>
		{/if}
	</span>
{/snippet}

{#if href}
	<!-- Callers pass already-resolved app routes or external URLs. -->
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
	<a {href}
		class={['btn', typeClass, variant, animation !== 'none' && animation, className]}
		{target}
		{rel}
		aria-label={ariaLabel}
		{onclick}
	>
		{@render content()}
	</a>
{:else}
	<button
		class={['btn', typeClass, variant, animation !== 'none' && animation, className]}
		{type}
		{disabled}
		{popovertarget}
		{popovertargetaction}
		aria-label={ariaLabel}
		{onclick}
	>
		{@render content()}
	</button>
{/if}

<style>
	.btn {
		--icon: 18px;
		--gap: 3px;
		--pad-y: 6px;
		--pad-icon: 7px;
		--pad-text: 9px;
		--shift: calc(var(--pad-icon) + var(--icon) + var(--gap) - var(--pad-text));
		--transform-ease: cubic-bezier(0.32, 0.72, 0, 1);
		--elastic-ease: cubic-bezier(0.34, 1.4, 0.64, 1); /* fallback when linear() is unsupported */
		--elastic-ease-out: cubic-bezier(0.34, 1.25, 0.64, 1);

		position: relative;
		display: inline-grid;
		line-height: 1;
		user-select: none;
		-webkit-tap-highlight-color: transparent;
		transition: transform 1.05s var(--elastic-ease);
	}

	@supports (animation-timing-function: linear(0, 1)) {
		.btn {
			--elastic-ease: linear(
				0,
				0.2178 2.1%,
				1.1144 8.49%,
				1.2959 10.7%,
				1.3463 11.81%,
				1.3705 12.94%,
				1.3726,
				1.3643 14.48%,
				1.3151 16.2%,
				1.0317 21.81%,
				0.941 24.01%,
				0.8912 25.91%,
				0.8694 27.84%,
				0.8698 29.21%,
				0.8824 30.71%,
				1.0122 38.33%,
				1.0357,
				1.046 42.71%,
				1.0416 45.7%,
				0.9961 53.26%,
				0.9839 57.54%,
				0.9853 60.71%,
				1.0012 68.14%,
				1.0056 72.24%,
				0.9981 86.66%,
				1 100%
			);
			--elastic-ease-out: linear(
				0,
				0.5737 7.6%,
				0.8382 11.87%,
				0.9463 14.19%,
				1.0292 16.54%,
				1.0886 18.97%,
				1.1258 21.53%,
				1.137 22.97%,
				1.1424 24.48%,
				1.1423 26.1%,
				1.1366 27.86%,
				1.1165 31.01%,
				1.0507 38.62%,
				1.0219 42.57%,
				0.9995 46.99%,
				0.9872 51.63%,
				0.9842 58.77%,
				1.0011 81.26%,
				1
			);
		}
	}

	.btn:active {
		transform: scaleX(0.955) scaleY(0.954);
	}

	.bg {
		grid-area: 1 / 1;
		border: var(--border-width) solid var(--color-ink);
		transition: transform 0.75s var(--elastic-ease-out);
	}

	.filled-dark,
	.filled-dark:hover,
	.filled-dark:focus-visible {
		color: var(--color-bg);
	}

	.filled-dark .bg {
		background: var(--color-ink);
	}

	.outline-dark,
	.outline-dark:hover,
	.outline-dark:focus-visible {
		color: var(--color-ink);
	}

	.outline-dark .bg {
		background: transparent;
	}

	.menu {
		--icon: 16px;
		--gap: 5px;
		--pad-y: 5px;
		--pad-icon: 8px;
		--pad-text: 8px;

		color: var(--color-ink);
		transition:
			transform 1.05s var(--elastic-ease),
			color 220ms ease-out;
	}

	.menu .bg {
		background: transparent;
		border-color: transparent;
		transition:
			transform 0.75s var(--elastic-ease-out),
			background-color 220ms ease-out,
			border-color 220ms ease-out;
	}

	/* Flush with the right edge at rest, matching header FAVORITES. */
	.menu.arrow-left .label,
	.menu.arrow-left .arrow.lead .arrow-layer {
		transform: translate3d(var(--pad-text), 0, 0);
	}

	@media (hover: hover) and (pointer: fine) {
		.menu:hover,
		.menu:focus-visible {
			color: var(--color-bg);
		}

		.menu:hover .bg,
		.menu:focus-visible .bg {
			background: var(--color-ink);
			border-color: var(--color-ink);
		}
	}

	.inner {
		grid-area: 1 / 1;
		position: relative;
		z-index: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--gap);
		padding: var(--pad-y) var(--pad-text);
	}

	.arrow-left .inner {
		padding: var(--pad-y) var(--pad-text) var(--pad-y) var(--pad-icon);
	}

	.label {
		display: block;
		transition: transform 0.6s var(--transform-ease);
	}

	.arrow {
		display: grid;
		width: var(--icon);
		height: var(--icon);
		place-items: center;
	}

	.arrow-layer {
		grid-area: 1 / 1;
		display: flex;
		transition:
			transform 0.6s var(--transform-ease),
			opacity 0.2s ease-out;
		transition-delay: calc(0.015s * var(--index));
	}

	.arrow.trail {
		position: absolute;
		right: var(--pad-icon);
	}

	.arrow.trail .arrow-layer {
		transform: translate3d(var(--shift), 0, 0);
		opacity: 0;
		transition-delay: calc(0.015s * var(--index));
	}

	@media (hover: hover) and (pointer: fine) {
		.btn:hover .bg,
		.btn:focus-visible .bg {
			transform: scaleX(1.015) scaleY(1.034) translateZ(0);
		}

		.arrow-left:hover .arrow.lead .arrow-layer,
		.arrow-left:focus-visible .arrow.lead .arrow-layer {
			transform: translate3d(calc(-1 * var(--shift)), 0, 0);
			opacity: 0;
			transition-delay: calc(-0.015s * var(--index));
		}

		.arrow-left:hover .arrow.trail .arrow-layer,
		.arrow-left:focus-visible .arrow.trail .arrow-layer {
			transform: translate3d(0, 0, 0);
			opacity: 1;
			transition-delay: calc(0.015s * var(--index) + 0.2s);
		}

		.arrow-left:hover .label,
		.arrow-left:focus-visible .label {
			transform: translate3d(calc(-1 * var(--shift)), 0, 0);
			transition-delay: 0.1s;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.btn,
		.bg,
		.label,
		.arrow-layer {
			transition: none;
		}
	}
</style>
