<script lang="ts">
	import { resolve } from '$app/paths';
	import type { EntryInput } from '$lib/admin/entry-form';

	let { data, form } = $props();
	const input = $derived((form?.input as EntryInput | undefined) ?? data.input);
</script>

<svelte:head>
	<title>{data.creating ? 'New entry' : input.title} — SND Archive</title>
</svelte:head>

<p class="back"><a href={resolve('/admin/entries')}>Entries</a></p>
<h1>{data.creating ? 'New entry' : input.title}</h1>

<form method="POST" action="?/save">
	{#if data.creating}
		<label>
			Id
			<input name="id" required value={input.id} />
		</label>
	{/if}
	<label>
		Title
		<input name="title" required value={input.title} />
	</label>
	<div class="row">
		<label>
			Publication
			<input name="publication" required value={input.publication} />
		</label>
		<label>
			Year
			<input name="year" required inputmode="numeric" value={input.year} />
		</label>
	</div>
	<div class="row">
		<label>
			Award flag
			<input name="award" required value={input.award} />
		</label>
		<label>
			Discipline
			<input name="discipline" required value={input.discipline} />
		</label>
		<label>
			Platform
			<input name="platform" required value={input.platform} />
		</label>
	</div>
	<label>
		All awards, one per line
		<textarea name="awards" rows="3">{input.awards}</textarea>
	</label>
	<div class="row">
		<label>
			Category
			<input name="category" required value={input.category} />
		</label>
		<label>
			Subcategory
			<input name="subcategory" value={input.subcategory} />
		</label>
		<label>
			Topic
			<input name="topic" value={input.topic} />
		</label>
	</div>
	<label>
		Description
		<textarea name="description" rows="5">{input.description}</textarea>
	</label>
	<label>
		Citation
		<textarea name="citation" rows="4">{input.citation}</textarea>
	</label>
	<label>
		Links, one per line
		<textarea name="links" rows="3">{input.links}</textarea>
	</label>
	<label>
		Thumbnail
		<input name="thumbnail" value={input.thumbnail} />
	</label>
	<label>
		Images, one path or URL per line
		<textarea name="images" rows="3">{input.images}</textarea>
	</label>
	<label>
		Credits
		<textarea name="credits" rows="4">{input.credits}</textarea>
	</label>
	<p class="hint">One Name|Role per line.</p>
	<label>
		Access
		<select name="access">
			<option value="public" selected={input.access === 'public'}>Public</option>
			<option value="member" selected={input.access === 'member'}>Member</option>
		</select>
	</label>
	<div class="checks">
		<label><input type="checkbox" name="student" checked={input.student} /> Student work</label>
		<label
			><input type="checkbox" name="nonEditorial" checked={input.nonEditorial} /> Non-editorial</label
		>
		<label
			><input type="checkbox" name="multiWinner" checked={input.multiWinner} /> Multiple awards</label
		>
	</div>
	{#if form?.error}
		<p class="error">{form.error}</p>
	{/if}
	<button type="submit">Save entry</button>
</form>

{#if !data.creating}
	<form class="delete" method="POST" action="?/delete">
		<button
			type="submit"
			onclick={(event) => {
				if (!confirm('Delete this entry?')) event.preventDefault();
			}}>Delete entry</button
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
	}

	.row {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 14px;
	}

	label {
		display: grid;
		gap: 6px;
		font-size: 14px;
	}

	input,
	textarea,
	select {
		padding: 10px 12px;
		border: var(--border-width) solid var(--color-ink);
		background: var(--color-bg);
		color: var(--color-ink);
		font: inherit;
		font-size: 16px;
	}

	.checks {
		display: flex;
		flex-wrap: wrap;
		gap: 16px;
	}

	.checks label {
		display: flex;
		gap: 8px;
		align-items: center;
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

	.error,
	.hint {
		margin: 0;
	}
</style>
