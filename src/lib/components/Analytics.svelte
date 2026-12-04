<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { onMount } from 'svelte';
	import { GA_MEASUREMENT_ID, installAnalytics, trackPage } from '$lib/analytics';

	let ready = false;

	onMount(() => {
		if (!GA_MEASUREMENT_ID) return;
		installAnalytics(GA_MEASUREMENT_ID);
		trackPage(GA_MEASUREMENT_ID);
		ready = true;
	});

	afterNavigate((nav) => {
		// The first load is counted from onMount. Later navigations are client-side.
		if (!ready || !nav.from) return;
		trackPage(GA_MEASUREMENT_ID);
	});
</script>
