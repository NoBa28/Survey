<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import Topbar from '#lib/components/Topbar.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import ShareDialog from '#lib/components/ShareDialog.svelte';
	import { confirm } from '#lib/ui/confirm.svelte.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { fmtDate, fmtDay, plural } from '#lib/ui/theme.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let shareFor = $state<(typeof data.surveys)[number] | null>(null);
	let shareOpen = $state(false);
</script>

<svelte:head><title>Meine Umfragen</title></svelte:head>

{#snippet createButton(label: string)}
	<form method="post" action="?/create" use:enhance>
		<button class="btn primary">{label}</button>
	</form>
{/snippet}

<Topbar />
<main class="container">
	<div class="row page-head">
		<h1>Meine Umfragen</h1>
		<span class="spacer"></span>
		{@render createButton('+ Neue Umfrage')}
	</div>

	<div class="grid">
		{#each data.surveys as s (s.id)}
			<article class="card survey-card">
				<div class="stripe"></div>
				<div class="body">
					<div class="row badges"><StatusBadge status={s.status} /></div>
					<h3>
						<a href={resolve('/(app)/surveys/[id]/edit', { id: s.id })}>{s.title || 'Unbenannt'}</a>
					</h3>
					<div class="stats">
						<span>{plural(s.responses, 'Antwort', 'Antworten')}</span>
						<span>{plural(s.questionCount, 'Frage', 'Fragen')}</span>
					</div>
					<div class="small muted">Geändert {fmtDate(s.updatedAt)}</div>
					<div class="small muted retention-note">
						Wird am {fmtDay(s.deleteAt)} automatisch gelöscht
					</div>
				</div>
				<div class="actions">
					<a class="btn sm" href={resolve('/(app)/surveys/[id]/edit', { id: s.id })}>Bearbeiten</a>
					<a class="btn sm" href={resolve('/(app)/surveys/[id]/results', { id: s.id })}>
						Antworten
					</a>
					<button
						class="btn sm"
						onclick={() => {
							shareFor = s;
							shareOpen = true;
						}}
					>
						Teilen
					</button>
					<span class="spacer"></span>
					<form
						method="post"
						action="?/delete"
						use:enhance={async ({ cancel }) => {
							if (
								!(await confirm(
									`«${s.title}» und alle ${s.responses} Antworten endgültig löschen?`,
									'Löschen'
								))
							)
								return cancel();
							return async ({ update }) => {
								await update();
								toast('Umfrage gelöscht');
							};
						}}
					>
						<input type="hidden" name="id" value={s.id} />
						<button class="btn sm icon ghost danger" title="Löschen" aria-label="Löschen">🗑</button>
					</form>
				</div>
			</article>
		{:else}
			<div class="empty card">
				<p>Sie haben noch keine Umfragen.</p>
				{@render createButton('Erste Umfrage erstellen')}
			</div>
		{/each}
	</div>
</main>

{#if shareFor}
	<ShareDialog bind:open={shareOpen} id={shareFor.id} status={shareFor.status} />
{/if}
