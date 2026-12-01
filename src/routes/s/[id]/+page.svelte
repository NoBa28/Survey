<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { browser } from '$app/env';
	import { resolve } from '$app/paths';
	import QuestionInput from '#lib/respond/QuestionInput.svelte';
	import { buildPages, isInput, validateAnswer } from '#lib/survey/logic.ts';
	import type { Answers } from '#lib/survey/schema.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// svelte-ignore state_referenced_locally
	const { survey, id, preview, closed, draft, isOwner } = data;
	const editHref = resolve('/(app)/surveys/[id]/edit', { id });
	const resultsHref = resolve('/(app)/surveys/[id]/results', { id });
	const pages = buildPages(survey.questions);

	let answers = $state<Answers>({});
	let current = $state(0);
	let errors = $state<Record<string, string>>({});
	let formError = $state('');
	let submitting = $state(false);
	let done = $state(false);
	let alreadyDone = $state(false);

	// Guard against answering twice by accident: a marker ONLY in the device's browser storage.
	// No cookie – the marker is never sent to the server and contains no personal data.
	// The notice required by FMG Art. 45c (purpose + how to refuse) is shown next to the submit button.
	const DONE_KEY = `survey-done:${id}`;
	function hasParticipated(): boolean {
		try {
			return localStorage.getItem(DONE_KEY) === '1';
		} catch {
			return false; // browser storage blocked
		}
	}
	function rememberParticipation(): void {
		try {
			localStorage.setItem(DONE_KEY, '1');
		} catch {
			// storage blocked (e.g. refused) – then without the marker
		}
	}
	onMount(() => {
		if (!preview && hasParticipated()) alreadyDone = true;
	});
	let website = $state(''); // Honeypot

	const page = $derived(pages[current]);
	const isLast = $derived(current === pages.length - 1);
	const numbers = $derived.by(() => {
		const m: Record<string, number> = {};
		let n = 0;
		for (const q of survey.questions) if (isInput(q)) m[q.id] = ++n;
		return m;
	});

	// clear the error as soon as the answer is corrected
	$effect(() => {
		for (const qid of Object.keys(errors)) {
			const q = survey.questions.find((x) => x.id === qid);
			if (q && isInput(q) && !validateAnswer(q, answers[qid], answers)) delete errors[qid];
		}
	});

	function validatePage(): string | null {
		const errs: Record<string, string> = {};
		for (const q of page.items) {
			if (!isInput(q)) continue;
			const e = validateAnswer(q, answers[q.id], answers);
			if (e) errs[q.id] = e;
		}
		errors = errs;
		return Object.keys(errs)[0] ?? null;
	}

	async function focusQuestion(qid: string) {
		await tick();
		const el = document.getElementById('q-' + qid);
		el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
		el?.querySelector<HTMLElement>('input, textarea, select')?.focus({ preventScroll: true });
	}

	/** Start the survey again from the beginning (preview, or the owner testing the live form). */
	function restart() {
		answers = {};
		errors = {};
		formError = '';
		website = '';
		current = 0;
		done = false;
		alreadyDone = false;
		window.scrollTo({ top: 0 });
	}

	function back() {
		current = Math.max(0, current - 1);
		errors = {};
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}

	async function next(e: SubmitEvent) {
		e.preventDefault();
		formError = '';
		const bad = validatePage();
		if (bad) return void focusQuestion(bad);
		if (!isLast) {
			current++;
			window.scrollTo({ top: 0, behavior: 'smooth' });
			return;
		}
		await submit();
	}

	async function submit() {
		if (preview) {
			done = true;
			return;
		}
		submitting = true;
		try {
			const res = await fetch(`/api/s/${id}/responses`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ answers, website })
			});
			if (!res.ok) {
				const body = (await res.json().catch(() => null)) as App.Error | null;
				formError = body?.message ?? 'Senden fehlgeschlagen. Bitte erneut versuchen.';
				const qid = body?.questionId;
				const pi = qid ? pages.findIndex((p) => p.items.some((q) => q.id === qid)) : -1;
				if (qid && pi >= 0) {
					current = pi;
					errors = { [qid]: formError };
					void focusQuestion(qid);
				}
				return;
			}
			rememberParticipation();
			done = true;
			window.scrollTo({ top: 0 });
		} catch {
			formError = 'Keine Verbindung. Bitte erneut versuchen.';
		} finally {
			submitting = false;
		}
	}
</script>

<svelte:head>
	<title>{survey.title || 'Umfrage'}</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="survey-page">
	{#if isOwner}
		<!-- Only for the account owner: the way back. Respondents see nothing of this. -->
		<nav class="owner-bar" class:preview aria-label="Umfrage verwalten">
			<a class="btn sm" href={editHref}>← Zurück zum Editor</a>
			<span class="owner-bar-text">
				{#if preview}
					Vorschau – Antworten werden nicht gespeichert.
				{:else if draft}
					Entwurf – nur Sie sehen diese Seite.
				{:else}
					Öffentliche Ansicht – eine Antwort hier wird gespeichert.
				{/if}
			</span>
			{#if preview && (current > 0 || done)}
				<button class="btn sm" onclick={restart}>Von vorne</button>
			{/if}
			<a class="btn sm" href={resultsHref}>Antworten</a>
		</nav>
	{/if}
	<div class="survey-wrap">
		{#if done && preview}
			<div class="card survey-head">
				<h1>{survey.title}</h1>
				<p class="desc strong-text">Ende der Vorschau.</p>
				<p class="desc">
					So sehen Teilnehmende die Seite nach dem Absenden. Es wurde nichts gespeichert.
				</p>
				<div class="row end-actions">
					<a class="btn primary" href={editHref}>Zurück zum Editor</a>
					<button class="btn" onclick={restart}>Vorschau neu starten</button>
				</div>
			</div>
		{:else if done}
			<div class="card survey-head">
				<h1>{survey.title}</h1>
				<p class="desc strong-text">Vielen Dank! Ihre Antwort wurde gespeichert.</p>
				{#if isOwner}
					<div class="row end-actions">
						<a class="btn primary" href={resultsHref}>Antworten ansehen</a>
						<a class="btn" href={editHref}>Zurück zum Editor</a>
					</div>
				{/if}
			</div>
		{:else if alreadyDone}
			<div class="card survey-head">
				<h1>{survey.title}</h1>
				<p class="desc">Sie haben an dieser Umfrage bereits teilgenommen. Vielen Dank!</p>
				{#if isOwner}
					<div class="row end-actions">
						<a class="btn primary" href={resultsHref}>Antworten ansehen</a>
						<button class="btn" onclick={restart}>Trotzdem erneut ausfüllen</button>
					</div>
				{/if}
			</div>
		{:else if closed && !preview}
			<div class="card survey-head">
				<h1>{survey.title}</h1>
				<p class="desc">Diese Umfrage nimmt keine Antworten mehr entgegen.</p>
			</div>
		{:else}
			{#if current === 0}
				<div class="card survey-head">
					<h1>{survey.title}</h1>
					{#if survey.description}<div class="desc">{survey.description}</div>{/if}
					{#if survey.questions.some((q) => 'required' in q && q.required)}
						<p class="small required-note">* Pflichtfeld</p>
					{/if}
				</div>
			{/if}
			{#if page.id !== '__start' && (page.title || page.description)}
				<div class="card section-head">
					<h2>{page.title}</h2>
					{#if page.description}<div class="desc">{page.description}</div>{/if}
				</div>
			{/if}

			<form novalidate onsubmit={next}>
				{#each page.items as q (q.id)}
					{#if q.type === 'statement'}
						<div class="card question">
							{#if q.title}<div class="qtitle">{q.title}</div>{/if}
							{#if q.description}<div class="statement-text muted">{q.description}</div>{/if}
						</div>
					{:else if isInput(q)}
						<div
							class="card question"
							class:has-error={!!errors[q.id]}
							id="q-{q.id}"
							role="group"
							aria-labelledby="qt-{q.id}"
						>
							<div class="qtitle" id="qt-{q.id}">
								<span class="qnum">{numbers[q.id]}.</span>
								{q.title || 'Frage'}
								{#if q.required}<span class="req" aria-label="Pflichtfeld">*</span>{/if}
							</div>
							{#if q.description}<div class="qdesc">{q.description}</div>{/if}
							<div class="qbody">
								{#if browser}
									<QuestionInput {q} {answers} labelId="qt-{q.id}" />
								{/if}
							</div>
							<div class="error-text" role="alert">{errors[q.id] ?? ''}</div>
						</div>
					{/if}
				{/each}

				<div class="hp" aria-hidden="true">
					<label>
						Website
						<input
							type="text"
							name="website"
							tabindex="-1"
							autocomplete="off"
							bind:value={website}
						/>
					</label>
				</div>

				<div class="nav">
					{#if current > 0}<button type="button" class="btn" onclick={back}>Zurück</button>{/if}
					<button type="submit" class="btn primary" disabled={submitting}>
						{submitting ? 'Wird gesendet …' : isLast ? 'Absenden' : 'Weiter'}
					</button>
					<span class="spacer"></span>
					{#if pages.length > 1}
						<span class="small muted">Seite {current + 1} von {pages.length}</span>
					{/if}
				</div>
				<div class="error-text" role="alert">{formError}</div>
				{#if isLast && !preview}
					<p class="small muted storage-note">
						Damit Sie nicht versehentlich doppelt antworten, merkt sich Ihr Browser nach dem
						Absenden, dass Sie teilgenommen haben. Dafür wird kein Cookie verwendet und nichts an
						den Server übertragen. Sie können das ablehnen, indem Sie Website-Daten in Ihren
						Browsereinstellungen blockieren oder löschen.
					</p>
				{/if}
				{#if pages.length > 1}
					<div class="progress" aria-hidden="true">
						<div style:width="{Math.round((current / pages.length) * 100)}%"></div>
					</div>
				{/if}
			</form>
		{/if}
	</div>
</div>
