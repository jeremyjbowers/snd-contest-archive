<script lang="ts">
	import { page } from '$app/state';

	let { form } = $props();
	const next = $derived(page.url.searchParams.get('next') ?? '/admin/entries');
</script>

<svelte:head>
	<title>Admin sign-in — SND Archive</title>
</svelte:head>

<main class="login">
	<p class="kicker">admin</p>
	<h1>Sign in to edit the archive.</h1>
	<p>Use the archive superuser or a staff login. This is separate from an SND membership.</p>
	<form method="POST" action="?/login">
		<input type="hidden" name="next" value={next} />
		<label>
			Login
			<input name="login" autocomplete="username" required value={form?.login ?? ''} />
		</label>
		<label>
			Password
			<input name="password" type="password" autocomplete="current-password" required />
		</label>
		{#if form?.error}
			<p class="error">{form.error}</p>
		{/if}
		<button type="submit">Sign in</button>
	</form>
</main>

<style>
	.login {
		max-width: 36rem;
		margin: 0 auto;
		padding: 48px var(--page-gutter) 80px;
	}

	.kicker {
		margin: 0 0 8px;
		font-size: 14px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	h1 {
		margin: 0 0 12px;
		font-family: var(--font-serif);
		font-size: 40px;
		font-weight: 450;
		line-height: 1.05;
	}

	form {
		display: grid;
		gap: 16px;
		margin-top: 28px;
	}

	label {
		display: grid;
		gap: 6px;
		font-size: 14px;
	}

	input {
		padding: 10px 12px;
		border: var(--border-width) solid var(--color-ink);
		background: var(--color-bg);
		color: var(--color-ink);
		font: inherit;
		font-size: 16px;
	}

	button {
		justify-self: start;
		padding: 10px 16px;
		border: var(--border-width) solid var(--color-ink);
		background: var(--color-ink);
		color: var(--color-bg);
		font: inherit;
		cursor: pointer;
	}

	.error {
		margin: 0;
	}
</style>
