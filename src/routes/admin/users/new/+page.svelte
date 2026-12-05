<script lang="ts">
	import { resolve } from '$app/paths';

	let { form } = $props();
	const draft = $derived(
		form?.draft ?? { login: '', role: 'staff', password: '', disabled: false }
	);
</script>

<svelte:head>
	<title>New account — SND Archive</title>
</svelte:head>

<p class="back"><a href={resolve('/admin/users')}>Users</a></p>
<h1>New account</h1>

<form method="POST">
	<label>
		Login
		<input name="login" required autocomplete="off" value={draft.login} />
	</label>
	<label>
		Role
		<select name="role">
			<option value="staff" selected={draft.role === 'staff'}>Staff — edit entries</option>
			<option value="superuser" selected={draft.role === 'superuser'}
				>Superuser — also manage accounts</option
			>
		</select>
	</label>
	<label>
		Password
		<input name="password" type="password" required autocomplete="new-password" minlength="10" />
	</label>
	{#if form?.error}
		<p class="error">{form.error}</p>
	{/if}
	<button type="submit">Create account</button>
</form>

<style>
	.back {
		margin: 0 0 8px;
	}

	h1 {
		margin: 0 0 24px;
		font-family: var(--font-serif);
		font-size: 36px;
		font-weight: 450;
	}

	form {
		display: grid;
		gap: 14px;
		max-width: 36rem;
	}

	label {
		display: grid;
		gap: 6px;
		font-size: 14px;
	}

	input,
	select {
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
