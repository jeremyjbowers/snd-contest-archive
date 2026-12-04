<script lang="ts">
	import { resolve } from '$app/paths';

	let { data } = $props();
</script>

<svelte:head>
	<title>Users — SND Archive</title>
</svelte:head>

<header class="intro">
	<p class="slug">Admin</p>
	<h1>Users</h1>
	<p>Staff can edit entries. Superusers can also add and change accounts.</p>
</header>

<p class="new"><a href={resolve('/admin/users/new')}>New account</a></p>

<table>
	<thead>
		<tr>
			<th>Login</th>
			<th>Role</th>
			<th>Status</th>
		</tr>
	</thead>
	<tbody>
		{#if data.envLogin}
			<tr>
				<td>{data.envLogin}</td>
				<td>Superuser</td>
				<td>Server environment</td>
			</tr>
		{/if}
		{#each data.accounts as account (account.login)}
			<tr>
				<td
					><a href={resolve('/admin/users/[login]', { login: account.login })}>{account.login}</a
					></td
				>
				<td>{account.role === 'superuser' ? 'Superuser' : 'Staff'}</td>
				<td>{account.disabled ? 'Disabled' : 'Active'}</td>
			</tr>
		{:else}
			{#if !data.envLogin}
				<tr>
					<td colspan="3">No accounts yet.</td>
				</tr>
			{/if}
		{/each}
	</tbody>
</table>

<style>
	.intro h1 {
		margin: 0 0 8px;
		font-family: var(--font-serif);
		font-size: 40px;
		font-weight: 450;
	}

	.slug {
		margin: 0;
		font-size: 14px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.new {
		margin: 24px 0;
	}

	.new a {
		padding: 10px 14px;
		border: var(--border-width) solid var(--color-ink);
		background: var(--color-bg);
		color: var(--color-ink);
		font: inherit;
		text-decoration: none;
	}

	table {
		width: 100%;
		border-collapse: collapse;
	}

	th,
	td {
		padding: 10px 8px;
		border-bottom: var(--border-width) solid var(--color-ink);
		text-align: left;
		vertical-align: baseline;
	}

	th {
		font-size: 13px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
</style>
