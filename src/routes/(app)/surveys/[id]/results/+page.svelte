<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Topbar from '#lib/components/Topbar.svelte';
	import ShareDialog from '#lib/components/ShareDialog.svelte';
	import SurveyNav from '#lib/components/SurveyNav.svelte';
	import StatsCard from '#lib/results/StatsCard.svelte';
	import Tooltip from '#lib/results/Tooltip.svelte';
	import { isInput, type InputQuestion } from '#lib/survey/logic.ts';
	import { formatAnswer } from '#lib/survey/stats.ts';
	import { confirm } from '#lib/ui/confirm.svelte.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { fmtDate, fmtDay } from '#lib/ui/theme.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const tab = $derived(
		page.url.searchParams.get('tab') === 'individual' ? 'individual' : 'summary'
	);
	const questions = $derived(data.survey.questions.filter((q): q is InputQuestion => isInput(q)));
	const responses = $derived(data.responses);
	let shareOpen = $state(false);
	let idx = $state(Number.MAX_SAFE_INTEGER);
	const index = $derived(Math.min(idx, responses.length - 1));
	const current = $derived(responses[index]);

	function onKey(e: KeyboardEvent) {
		if (tab !== 'individual' || (e.target as HTMLElement).matches('input, textarea, select'))
			return;
		if (e.key === 'ArrowLeft' && index > 0) idx = index - 1;
		if (e.key === 'ArrowRight' && index < responses.length - 1) idx = index + 1;
	}
</script>

<svelte:head><title>Antworten – {data.survey.title}</title></svelte:head>
<svelte:window onkeydown={onKey} />

<Topbar>
	<span class="strong ellipsis">{data.survey.title}</span>
	<SurveyNav id={data.id} active="results" responses={responses.length} />
	{#snippet actions()}
		<a class="btn sm" href={resolve('/s/[id]?preview=1', { id: data.id })}>Vorschau</a>
		<button class="btn sm" onclick={() => (shareOpen = true)}>Teilen</button>
	{/snippet}
</Topbar>

<main class="container narrow">
	<div class="row page-head">
		<h1>{responses.length} {responses.length === 1 ? 'Antwort' : 'Antworten'}</h1>
		<span class="spacer"></span>
		<a
			class="btn sm"
			href={resolve('/(app)/surveys/[id]/export.csv', { id: data.id })}
			data-sveltekit-reload
		>
			CSV / Excel
		</a>
		{#if responses.length}
			<form
				method="post"
				action="?/deleteAll"
				use:enhance={async ({ cancel }) => {
					if (
						!(await confirm(
							`Alle ${responses.length} Antworten endgültig löschen?`,
							'Alle löschen'
						))
					)
						return cancel();
					return async ({ update }) => {
						await update();
						toast('Antworten gelöscht');
					};
				}}
			>
				<button class="btn sm danger">Alle löschen</button>
			</form>
		{/if}
	</div>

	{#if responses.length}
		<nav class="tabs subtabs" aria-label="Ansicht">
			<a
				class="tab"
				class:active={tab === 'summary'}
				aria-current={tab === 'summary' ? 'page' : undefined}
				href={resolve('/(app)/surveys/[id]/results?tab=summary', { id: data.id })}
			>
				Zusammenfassung
			</a>
			<a
				class="tab"
				class:active={tab === 'individual'}
				aria-current={tab === 'individual' ? 'page' : undefined}
				href={resolve('/(app)/surveys/[id]/results?tab=individual', { id: data.id })}
			>
				Einzelantworten
			</a>
		</nav>
	{/if}

	{#if !responses.length}
		<div class="card empty">
			<p>Noch keine Antworten.</p>
			{#if data.status !== 'open'}
				<p class="small">
					Die Umfrage ist nicht veröffentlicht.
					<a href={resolve('/(app)/surveys/[id]/edit', { id: data.id })}>Zum Editor</a>
				</p>
			{:else}
				<button class="btn primary" onclick={() => (shareOpen = true)}>Link teilen</button>
			{/if}
		</div>
	{:else if tab === 'summary'}
		<p class="muted small">
			Letzte Antwort: {fmtDate(responses[responses.length - 1].createdAt)} · Automatische Löschung am
			{fmtDay(data.deleteAt)}
		</p>
		{#each questions as q (q.id)}
			<StatsCard {q} {responses} />
		{/each}
	{:else if current}
		<div class="card">
			<div class="resp-nav">
				<button
					class="btn icon"
					aria-label="Vorherige Antwort"
					disabled={index === 0}
					onclick={() => (idx = index - 1)}
				>
					‹
				</button>
				<span>Antwort {index + 1} von {responses.length}</span>
				<button
					class="btn icon"
					aria-label="Nächste Antwort"
					disabled={index === responses.length - 1}
					onclick={() => (idx = index + 1)}
				>
					›
				</button>
				<span class="spacer"></span>
				<span class="small muted">{fmtDate(current.createdAt)}</span>
				<form
					method="post"
					action="?/deleteOne"
					use:enhance={async ({ cancel }) => {
						if (!(await confirm('Diese Antwort löschen?', 'Löschen'))) return cancel();
						return async ({ update }) => {
							await update();
							toast('Antwort gelöscht');
						};
					}}
				>
					<input type="hidden" name="responseId" value={current.id} />
					<button class="btn sm danger">Löschen</button>
				</form>
			</div>
		</div>
		<div class="card">
			{#each questions as q (q.id)}
				{@const v = formatAnswer(q, current.answers)}
				<div class="answer-block">
					<div class="qt">{q.title || '(ohne Titel)'}</div>
					<div class="av" class:none={v === null}>
						{#if v === null}Keine Antwort{:else if q.type === 'rating'}{'★'.repeat(
								Number(v)
							)}{'☆'.repeat(Math.max(0, (q.max ?? 5) - Number(v)))}
							({v}){:else}{v}{/if}
					</div>
				</div>
			{/each}
		</div>
	{/if}
</main>

<Tooltip />
<ShareDialog bind:open={shareOpen} id={data.id} status={data.status} />
