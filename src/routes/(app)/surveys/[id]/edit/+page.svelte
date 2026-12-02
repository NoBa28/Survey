<script lang="ts">
	import { untrack } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Topbar from '#lib/components/Topbar.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import ShareDialog from '#lib/components/ShareDialog.svelte';
	import SurveyNav from '#lib/components/SurveyNav.svelte';
	import QuestionEditor from '#lib/editor/QuestionEditor.svelte';
	import QuestionSummary from '#lib/editor/QuestionSummary.svelte';
	import TypeMenu from '#lib/editor/TypeMenu.svelte';
	import { EditorState, type SaveState } from '#lib/editor/editor.svelte.ts';
	import { isInput } from '#lib/survey/logic.ts';
	import type { QuestionType, SurveyStatus } from '#lib/survey/schema.ts';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import { fmtDay } from '#lib/ui/theme.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// The editor keeps its own mutable copy of the loaded data.
	// svelte-ignore state_referenced_locally
	const editor = new EditorState(data.id, structuredClone(data.survey), data.status);

	let menuOpen = $state(false);
	let insertAt = $state(0);
	let shareOpen = $state(false);

	// Autosave: the effect reacts ONLY to the survey data. `changed()` also reads the save
	// state; without untrack, every state change would trigger another save.
	$effect(() => {
		const snapshot = JSON.stringify(editor.data);
		untrack(() => editor.changed(snapshot));
	});

	const saveLabels: Record<SaveState, string> = {
		saved: 'Gespeichert',
		dirty: 'Ungespeichert',
		saving: 'Speichert …',
		error: 'Fehler beim Speichern',
		expired: 'Nicht gespeichert'
	};

	const numbers = $derived.by(() => {
		let n = 0;
		return editor.questions.map((q) => (isInput(q) ? ++n : null));
	});

	beforeNavigate(({ willUnload, cancel, to }) => {
		if (!editor.pending) return;
		if (willUnload) return cancel(); // the browser asks «leave page?»
		if (editor.saveState === 'expired') return; // nothing can be saved; the notice explains it
		// Save first, then continue: otherwise the next page (e.g. the preview) could load the old state.
		cancel();
		void editor.flush().then(() => {
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- to.url comes from a link that was already resolved
			if (to?.url) void goto(to.url);
		});
	});

	async function setStatus(s: SurveyStatus) {
		try {
			await editor.setStatus(s);
			toast(s === 'open' ? 'Umfrage veröffentlicht' : 'Umfrage geschlossen');
		} catch (e) {
			toast(e instanceof Error ? e.message : 'Fehler');
		}
	}

	function openMenu(at: number) {
		insertAt = at;
		menuOpen = true;
	}
</script>

<svelte:head><title>{editor.data.title || 'Umfrage'} – Editor</title></svelte:head>

<Topbar>
	<span class="strong ellipsis">{editor.data.title || 'Umfrage'}</span>
	<SurveyNav id={editor.id} active="edit" responses={data.responses} />
	{#snippet status()}
		<div class="row topbar-status">
			<span
				class="save-state"
				class:error-text={editor.saveState === 'error'}
				aria-live="polite"
				title={editor.saveError}
			>
				{saveLabels[editor.saveState]}
			</span>
			<StatusBadge status={editor.status} />
		</div>
	{/snippet}
	{#snippet actions()}
		<div class="row">
			<a class="btn sm" href={resolve('/s/[id]?preview=1', { id: editor.id })}>Vorschau</a>
			<button
				class="btn sm"
				onclick={async () => {
					await editor.flush();
					shareOpen = true;
				}}
			>
				Teilen
			</button>
			{#if editor.status === 'open'}
				<button class="btn sm" onclick={() => setStatus('closed')}>Schliessen</button>
			{:else}
				<button class="btn sm primary" onclick={() => setStatus('open')}>
					{editor.status === 'draft' ? 'Veröffentlichen' : 'Wieder öffnen'}
				</button>
			{/if}
		</div>
	{/snippet}
</Topbar>

<main class="container narrow">
	{#if editor.saveState === 'expired'}
		<div class="card notice" role="alert">
			<p>
				<strong>Ihre Sitzung ist abgelaufen.</strong> Änderungen seit dem letzten Speichern sind
				noch nicht gesichert. Melden Sie sich in einem
				<a href={resolve('/(auth)/login')} target="_blank" rel="noopener">neuen Tab</a> an und speichern
				Sie dann erneut.
			</p>
			<button class="btn primary" onclick={() => editor.retry()}>Erneut speichern</button>
		</div>
	{/if}
	{#if data.responses > 0}
		<div class="card notice" role="note">
			<p>
				<strong>
					Für diese Umfrage gibt es bereits {data.responses}
					{data.responses === 1 ? 'Antwort' : 'Antworten'}.
				</strong>
				Wenn Sie Fragen oder Optionen löschen oder ändern, passen bestehende Antworten nicht mehr dazu:
				Sie erscheinen in der Auswertung als «(entfernte Option)» oder fehlen ganz.
			</p>
		</div>
	{/if}
	<div class="card editor-head">
		<input
			type="text"
			class="head-title"
			placeholder="Titel der Umfrage"
			aria-label="Titel"
			bind:value={editor.data.title}
		/>
		<textarea
			class="head-desc"
			rows="2"
			placeholder="Beschreibung (optional)"
			aria-label="Beschreibung"
			bind:value={editor.data.description}></textarea>
		<p class="small muted retention-note">
			Diese Umfrage wird am {fmtDay(data.deleteAt)} samt allen Antworten automatisch gelöscht.
		</p>
	</div>

	<div class="q-list">
		{#each editor.questions as q, i (q.id)}
			{#if editor.active === q.id}
				<QuestionEditor {editor} {q} index={i} onInsert={openMenu} />
			{:else}
				<QuestionSummary {q} number={numbers[i]} onOpen={() => (editor.active = q.id)} />
			{/if}
		{:else}
			<div class="card empty">Noch keine Fragen. Fügen Sie die erste hinzu.</div>
		{/each}
	</div>
	<div class="add-bar">
		<button class="btn primary" onclick={() => openMenu(editor.questions.length)}>
			+ Frage hinzufügen
		</button>
	</div>
</main>

<TypeMenu bind:open={menuOpen} onPick={(t: QuestionType) => editor.add(t, insertAt)} />
<ShareDialog
	bind:open={shareOpen}
	id={editor.id}
	status={editor.status}
	onPublish={() => setStatus('open')}
/>
