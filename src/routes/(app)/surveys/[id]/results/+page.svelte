<script lang="ts">
	import { enhance } from '$app/forms';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Topbar from '#lib/components/Topbar.svelte';
	import ShareDialog from '#lib/components/ShareDialog.svelte';
	import SurveyNav from '#lib/components/SurveyNav.svelte';
	import StatsCard from '#lib/results/StatsCard.svelte';
	import Tooltip from '#lib/results/Tooltip.svelte';
	import { isInput, type InputQuestion } from '#lib/survey/logic.ts';
	import {
		formatAnswer,
		guessNameQuestion,
		nameCandidates,
		respondentLabel,
		respondentName
	} from '#lib/survey/stats.ts';
	import { confirm } from '#lib/ui/confirm.svelte.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { fmtDate, fmtDay } from '#lib/ui/theme.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The view lives in the URL (?tab=…&by=…&r=…), so reloading, the back button and links keep it.
	// \u00AD is a soft hyphen: long labels may break there on very narrow screens
	const VIEWS = [
		['summary', 'Zusammen\u00ADfassung'],
		['table', 'Tabelle'],
		['individual', 'Einzel\u00ADantworten']
	] as const;
	const params = $derived(page.url.searchParams);
	const tab = $derived(VIEWS.find(([t]) => t === params.get('tab'))?.[0] ?? 'summary');
	const questions = $derived(data.survey.questions.filter((q): q is InputQuestion => isInput(q)));
	const responses = $derived(data.responses);
	let shareOpen = $state(false);

	// Which question names the person (?by=<question id>; empty = only numbers, as ids never are)
	const candidates = $derived(nameCandidates(questions));
	const nameQ = $derived(
		params.get('by') === ''
			? undefined
			: (candidates.find((q) => q.id === params.get('by')) ?? guessNameQuestion(questions))
	);
	const labels = $derived(responses.map((r, i) => respondentLabel(nameQ, r, i)));
	// in the picker the position comes first anyway: «3. Anna», or «Antwort 3 · #47» without a name
	const pickerLabel = (i: number) => {
		const name = respondentName(nameQ, responses[i]);
		return name ? `${i + 1}. ${name}` : labels[i];
	};
	/** «★★★★☆ (4)» – built in one piece, as the answer box keeps every space and line break. */
	const stars = (v: string, max = 5) => {
		const n = Number(v);
		return `${'★'.repeat(n)}${'☆'.repeat(Math.max(0, max - n))} (${v})`;
	};

	// Individual view: the response with ?r=<id>, otherwise the newest one
	const index = $derived.by(() => {
		const i = responses.findIndex((r) => String(r.id) === params.get('r'));
		return i >= 0 ? i : responses.length - 1;
	});
	const current = $derived(responses[index]);

	/** Link to this page with some query parameters changed (undefined removes one). */
	function link(changes: Record<string, string | number | undefined>): string {
		const merged = { ...Object.fromEntries(params), ...changes };
		const query = Object.entries(merged)
			.filter(([, v]) => v !== undefined)
			.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
			.join('&');
		return resolve(`/(app)/surveys/[id]/results?${query}`, { id: data.id });
	}
	/** Changes the view in place: no new history entry, scroll position and focus stay. */
	function replaceView(changes: Parameters<typeof link>[0]) {
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- link() returns resolve(…)
		return goto(link(changes), { replace: true, reset: false });
	}
	const responseLink = (i: number) => link({ tab: 'individual', r: responses[i]?.id });
	const show = (i: number) => replaceView({ tab: 'individual', r: responses[i]?.id });

	function onKey(e: KeyboardEvent) {
		if (tab !== 'individual' || (e.target as HTMLElement).matches('input, textarea, select'))
			return;
		if (e.key === 'ArrowLeft' && index > 0) void show(index - 1);
		if (e.key === 'ArrowRight' && index < responses.length - 1) void show(index + 1);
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

<main class="container" class:narrow={tab !== 'table'}>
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
		<div class="row results-bar">
			<nav class="tabs" aria-label="Ansicht">
				<!-- eslint-disable svelte/no-navigation-without-resolve -- link() returns resolve(…) -->
				{#each VIEWS as [t, text] (t)}
					<a
						class="tab"
						class:active={tab === t}
						aria-current={tab === t ? 'page' : undefined}
						href={link({ tab: t })}
					>
						{text}
					</a>
				{/each}
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</nav>
			<span class="spacer"></span>
			{#if candidates.length}
				<label class="small name-pick">
					<span class="muted">Personen benennen nach</span>
					<select
						value={nameQ?.id ?? ''}
						onchange={(e) => replaceView({ by: e.currentTarget.value })}
					>
						<option value="">– Nummer –</option>
						{#each candidates as q (q.id)}
							<option value={q.id}>{q.title || '(ohne Titel)'}</option>
						{/each}
					</select>
				</label>
			{/if}
		</div>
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
			<!-- the answers to the name question are the names themselves -->
			<StatsCard
				{q}
				{responses}
				label={q === nameQ ? undefined : (r: number) => labels[r]}
				href={responseLink}
			/>
		{/each}
	{:else if tab === 'table'}
		{@const columns = questions.filter((q) => q !== nameQ)}
		<p class="muted small">
			Eine Zeile pro Person, chronologisch. Klick auf den Namen öffnet die Einzelantwort.
		</p>
		<div class="card flush">
			<div class="table-wrap">
				<table class="data responses-table">
					<thead>
						<tr>
							<th class="sticky">{nameQ ? nameQ.title || '(ohne Titel)' : 'Antwort'}</th>
							<th>Eingegangen</th>
							{#each columns as q (q.id)}<th>{q.title || '(ohne Titel)'}</th>{/each}
						</tr>
					</thead>
					<tbody>
						{#each responses as r, i (r.id)}
							<tr>
								<th class="sticky row-head">
									<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- responseLink() returns a resolved path -->
									<a href={responseLink(i)}>{labels[i]}</a>
								</th>
								<td class="nowrap muted">{fmtDate(r.createdAt)}</td>
								{#each columns as q (q.id)}
									{@const v = formatAnswer(q, r.answers)}
									<td>
										{#if v === null}
											<span class="muted">–</span>
										{:else}
											<div class="cell" title={v}>{v}</div>
										{/if}
									</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{:else if current}
		<div class="card">
			<div class="resp-nav">
				<div class="resp-step">
					<button
						class="btn icon"
						aria-label="Vorherige Antwort"
						disabled={index === 0}
						onclick={() => show(index - 1)}
					>
						‹
					</button>
					<span class="nowrap">Antwort {index + 1} von {responses.length}</span>
					<button
						class="btn icon"
						aria-label="Nächste Antwort"
						disabled={index === responses.length - 1}
						onclick={() => show(index + 1)}
					>
						›
					</button>
				</div>
				<select
					class="resp-pick"
					aria-label="Antwort wählen"
					value={index}
					onchange={(e) => show(Number(e.currentTarget.value))}
				>
					{#each responses as r, i (r.id)}
						<option value={i}>{pickerLabel(i)}</option>
					{/each}
				</select>
				<span class="resp-meta small muted">
					<span class="nowrap">#{current.id} ·</span>
					<span class="nowrap">{fmtDate(current.createdAt)}</span>
				</span>
				<form
					class="resp-delete"
					method="post"
					action="?/deleteOne"
					use:enhance={async ({ cancel }) => {
						if (!(await confirm('Diese Antwort löschen?', 'Löschen'))) return cancel();
						const next = responses[index + 1] ?? responses[index - 1];
						return async ({ result, update }) => {
							await update();
							if (result.type !== 'success') return;
							toast('Antwort gelöscht');
							if (next) await replaceView({ r: next.id });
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
						{v === null ? 'Keine Antwort' : q.type === 'rating' ? stars(v, q.max) : v}
					</div>
				</div>
			{/each}
		</div>
	{/if}
</main>

<Tooltip />
<ShareDialog bind:open={shareOpen} id={data.id} status={data.status} />
