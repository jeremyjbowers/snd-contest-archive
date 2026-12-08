<script lang="ts">
	let { size = 24, color = 'currentColor' }: { size?: number; color?: string } = $props();
</script>

<!-- Tabler: brand-x -->
<svg
	class="icon"
	viewBox="0 0 24 24"
	aria-hidden="true"
	style:width="{size}px"
	style:height="{size}px"
	style:color
>
	<path d="M4 4l11.733 16h4.267l-11.733 -16l-4.267 0" />
	<path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772" />
</svg>

<style>
	.icon {
		display: block;
		flex: none;
	}

	path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
