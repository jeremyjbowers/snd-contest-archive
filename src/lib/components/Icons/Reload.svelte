<script lang="ts">
	let {
		size = 24,
		color = 'currentColor',
		flip = false
	}: {
		size?: number;
		color?: string;
		flip?: boolean;
	} = $props();
</script>

<!-- Tabler: reload -->
<svg
	class={['icon', { flip }]}
	viewBox="0 0 24 24"
	width={size}
	height={size}
	aria-hidden="true"
	style:color
>
	<path d="M19.933 13.041a8 8 0 1 1 -9.925 -8.788c3.899 -1 7.935 1.007 9.425 4.747" />
	<path d="M20 4v5h-5" />
</svg>

<style>
	.icon {
		display: block;
		flex: none;
	}

	.flip {
		transform: scaleX(-1);
	}

	path {
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
