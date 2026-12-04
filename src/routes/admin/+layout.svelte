<script lang="ts">
	import AdminFrame from '$lib/components/admin/AdminFrame.svelte';

	let { children, data } = $props();
</script>

<svelte:head>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if data.admin}
	<AdminFrame login={data.admin.login} role={data.admin.role}>
		{@render children()}
	</AdminFrame>
{:else}
	{@render children()}
{/if}
