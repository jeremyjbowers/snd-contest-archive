<script lang="ts">
	let { size = 24, color = 'currentColor' }: { size?: number; color?: string } = $props();
</script>

<!-- Tabler: chevron-up. Points up; rotate the parent to aim it. -->
<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" style:width="{size}px" style:height="{size}px" style:color>
	<path d="m6 15l6-6l6 6" />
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
