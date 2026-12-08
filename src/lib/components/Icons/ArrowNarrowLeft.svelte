<script lang="ts">
	let {
		size = 24,
		color = 'currentColor',
		strokeWidth = 2
	}: {
		size?: number;
		color?: string;
		strokeWidth?: number;
	} = $props();
</script>

<!-- Tabler: arrow-narrow-left -->
<svg
	class="icon"
	viewBox="0 0 24 24"
	width={size}
	height={size}
	aria-hidden="true"
	style:color
	style:--stroke={strokeWidth}
>
	<path d="M5 12l14 0" />
	<path d="M5 12l4 4" />
	<path d="M5 12l4 -4" />
</svg>

<style>
	.icon {
		display: block;
		flex: none;
	}

	path {
		fill: none;
		stroke: currentColor;
		stroke-width: var(--stroke, 2);
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
