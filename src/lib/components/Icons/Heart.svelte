<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';

	let {
		size = 24,
		color = 'currentColor',
		filled = false
	}: {
		size?: number;
		color?: string;
		filled?: boolean;
	} = $props();

	let prev: boolean | undefined;

	// Pop only on unfilled -> filled, never on initial mount.
	function pop(node: SVGSVGElement) {
		const shouldPop = prev === false && filled;
		prev = filled;
		if (!shouldPop || prefersReducedMotion.current) return;
		node.animate(
			[
				{ transform: 'scale(0.88)', offset: 0, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
				{ transform: 'scale(1.3)', offset: 0.38, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' },
				{ transform: 'scale(0.94)', offset: 0.7, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
				{ transform: 'scale(1.04)', offset: 0.88 },
				{ transform: 'scale(1)', offset: 1 }
			],
			{ duration: 460 }
		);
	}
</script>

<!-- Tabler: heart. Filled keeps the stroke. -->
<svg
	class={['icon', { filled }]}
	viewBox="0 0 24 24"
	aria-hidden="true"
	style:width="{size}px"
	style:height="{size}px"
	style:color
	{@attach pop}
>
	<path d="M19.5 12.572L12 20l-7.5-7.428A5 5 0 1 1 12 6.006a5 5 0 1 1 7.5 6.572" />
</svg>

<style>
	.icon {
		display: block;
		flex: none;
		transform-origin: center;
	}

	path {
		fill: var(--heart-empty-fill, transparent);
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
		transition: fill 200ms ease-out;
	}

	.filled path {
		fill: var(--heart-fill, var(--color-teal));
	}

	@media (prefers-reduced-motion: reduce) {
		path {
			transition: none;
		}
	}
</style>
