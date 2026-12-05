<script lang="ts">
	import { resolve } from '$app/paths';

	let { data } = $props();
	const number = new Intl.NumberFormat('en-US');
</script>

<svelte:head>
	<title>Entries — SND Archive</title>
</svelte:head>

<header class="intro">
	<p class="slug">Admin</p>
	<h1>Entries</h1>
	<p>
		{number.format(data.entries.length)} rows. Search matches the title, publication, category, and credits.
	</p>
</header>

<form class="find" method="GET">
	<input
		name="q"
		type="search"
		value={data.q}
		placeholder="Search entries"
		aria-label="Search entries"
	/>
	<button type="submit">Search</button>
	<a href={resolve('/admin/entries/[id]', { id: 'new' })}>New entry</a>
</form>

<div class="table-wrap">
	<table>
		<thead>
			<tr>
				<th>Title</th>
				<th>Publication</th>
				<th>Year</th>
				<th>Award</th>
			</tr>
		</thead>
		<tbody>
			{#each data.entries as entry (entry.id)}
				<tr>
					<td><a href={resolve('/admin/entries/[id]', { id: entry.id })}>{entry.title}</a></td>
					<td>{entry.publication}</td>
					<td>{entry.year}</td>
					<td>{entry.award}</td>
				</tr>
			{:else}
				<tr>
					<td colspan="4">No entries match.</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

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

	.find {
		display: flex;
		flex-wrap: wrap;
		gap: 12px;
		align-items: center;
		margin: 24px 0;
	}

	input {
		flex: 1 1 12rem;
		min-width: 0;
		padding: 10px 12px;
		border: var(--border-width) solid var(--color-ink);
		background: var(--color-bg);
		color: var(--color-ink);
		font: inherit;
	}

	button,
	.find a {
		padding: 10px 14px;
		border: var(--border-width) solid var(--color-ink);
		background: var(--color-bg);
		color: var(--color-ink);
		font: inherit;
		text-decoration: none;
		cursor: pointer;
	}

	.table-wrap {
		max-width: 100%;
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

	@media (max-width: 700px) {
		thead {
			display: none;
		}

		tr {
			display: block;
			padding: 12px 0;
			border-bottom: var(--border-width) solid var(--color-ink);
		}

		td {
			display: block;
			width: auto;
			padding: 0;
			border: 0;
		}

		td:nth-child(2) {
			margin-top: 2px;
		}

		td:nth-child(3),
		td:nth-child(4) {
			display: inline;
		}

		td:nth-child(3)::after {
			content: ' · ';
		}
	}

	th {
		font-size: 13px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
</style>
