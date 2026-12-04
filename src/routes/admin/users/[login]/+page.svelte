<script lang="ts">
	import { resolve } from '$app/paths';

	let { data, form } = $props();
	const role = $derived(form?.draft?.role ?? data.account.role);
	const disabled = $derived(form?.draft?.disabled ?? data.account.disabled);
</script>

<svelte:head>
	<title>{data.account.login} — SND Archive</title>
</svelte:head>

<p class="back"><a href={resolve('/admin/users')}>Users</a></p>
<h1>{data.account.login}</h1>

<form method="POST" action="?/save">
	<label>
		Role
		<select name="role">
			<option value="staff" selected={role === 'staff'}>Staff — edit entries</option>
			<option value="superuser" selected={role === 'superuser'}
				>Superuser — also manage accounts</option
			>
		</select>
	</label>
	<label>
		New password
		<input name="password" type="password" autocomplete="new-password" minlength="10" />
	</label>
	<p class="hint">Leave the password blank to keep the current one.</p>
	{#if !data.self}
		<label class="check">
			<input type="checkbox" name="disabled" checked={disabled} />
			Disabled
		</label>
	{/if}
	{#if form?.error}
		<p class="error">{form.error}</p>
	{/if}
	<button type="submit">Save account</button>
</form>

{#if !data.self}
	<form class="delete" method="POST" action="?/delete">
		<button
			type="submit"
			onclick={(event) => {
				if (!confirm('Delete this account?')) event.preventDefault();
			}}>Delete account</button
		>
	</form>
{/if}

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

	.check {
		display: flex;
		gap: 8px;
		align-items: center;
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

	.check input {
		padding: 0;
	}

	.hint,
	.error {
		margin: 0;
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

	.delete {
		margin-top: 28px;
	}

	.delete button {
		background: transparent;
		color: var(--color-ink);
	}
</style>
