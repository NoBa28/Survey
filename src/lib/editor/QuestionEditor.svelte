<script lang="ts">
	import {
		DATE_MAX,
		DATE_MIN,
		TYPES,
		formatIsoDate,
		scaleRange,
		settingsProblem
	} from '#lib/survey/logic.ts';
	import type { Question, QuestionType } from '#lib/survey/schema.ts';
	import Switch from '#lib/ui/Switch.svelte';
	import NumberField from '#lib/ui/NumberField.svelte';
	import ItemListEditor from './ItemListEditor.svelte';
	import type { EditorState } from './editor.svelte.ts';

	let {
		editor,
		q,
		index,
		onInsert
	}: { editor: EditorState; q: Question; index: number; onInsert: (at: number) => void } = $props();

	const problem = $derived(settingsProblem(q));
	const typeEntries = Object.entries(TYPES) as [QuestionType, (typeof TYPES)[QuestionType]][];
	const markers: Record<string, (k: number) => string> = {
		choice: () => '◯',
		checkbox: () => '☐',
		dropdown: (k) => `${k + 1}.`,
		ranking: () => '≡'
	};
</script>

<div class="card q-card active" class:section-card={q.type === 'section'}>
	<div class="q-grid">
		<input
			type="text"
			id="title-{q.id}"
			class="q-title-input"
			placeholder={q.type === 'section' ? 'Titel der Seite' : 'Frage'}
			aria-label="Fragetext"
			bind:value={q.title}
		/>
		<select
			aria-label="Fragetyp"
			value={q.type}
			onchange={(e) => editor.changeType(index, e.currentTarget.value as QuestionType)}
		>
			{#each typeEntries as [key, info] (key)}
				<option value={key}>{info.icon}&nbsp;&nbsp;{info.label}</option>
			{/each}
		</select>
	</div>

	<div class="field description-field">
		{#if q.type === 'statement' || q.type === 'section'}
			<textarea
				rows="2"
				placeholder={q.type === 'statement' ? 'Text' : 'Beschreibung (optional)'}
				aria-label="Beschreibung"
				bind:value={q.description}></textarea>
		{:else}
			<input
				type="text"
				placeholder="Beschreibung (optional)"
				aria-label="Beschreibung"
				bind:value={q.description}
			/>
		{/if}
	</div>

	<div class="q-body">
		{#if q.type === 'choice' || q.type === 'dropdown' || q.type === 'checkbox' || q.type === 'ranking'}
			<ItemListEditor items={q.options} addLabel="Option" marker={markers[q.type]} />
			{#if q.type !== 'ranking'}
				<div class="row sub toggles">
					<Switch label="«Sonstiges» erlauben" bind:checked={q.allowOther} />
				</div>
			{/if}
			{#if q.type === 'checkbox'}
				<div class="inline-fields sub">
					<NumberField label="Mindestens auswählen" min={0} step={1} bind:value={q.minSelect} />
					<NumberField label="Höchstens auswählen" min={0} step={1} bind:value={q.maxSelect} />
				</div>
			{/if}
		{:else if q.type === 'matrix'}
			<div class="inline-fields lists">
				<div class="field">
					<div class="field-label">Zeilen</div>
					<ItemListEditor items={q.rows} addLabel="Zeile" marker={(k) => `${k + 1}.`} />
				</div>
				<div class="field">
					<div class="field-label">Spalten</div>
					<ItemListEditor items={q.columns} addLabel="Spalte" marker={() => '◯'} />
				</div>
			</div>
		{:else if q.type === 'rating'}
			<div class="field narrow-field">
				<label for="stars-{q.id}">Anzahl Sterne</label>
				<select id="stars-{q.id}" bind:value={() => q.max ?? 5, (v) => (q.max = Number(v))}>
					{#each [3, 4, 5, 6, 7, 8, 9, 10] as n (n)}<option value={n}>{n}</option>{/each}
				</select>
			</div>
		{:else if q.type === 'scale'}
			{@const [min, max] = scaleRange(q)}
			<div class="inline-fields">
				<div class="field">
					<label for="smin-{q.id}">Von</label>
					<select
						id="smin-{q.id}"
						value={min}
						onchange={(e) => (q.min = Number(e.currentTarget.value) as 0 | 1)}
					>
						<option value={0}>0</option>
						<option value={1}>1</option>
					</select>
				</div>
				<div class="field">
					<label for="smax-{q.id}">Bis</label>
					<select
						id="smax-{q.id}"
						value={max}
						onchange={(e) => (q.max = Number(e.currentTarget.value))}
					>
						{#each [2, 3, 4, 5, 6, 7, 8, 9, 10] as n (n)}<option value={n}>{n}</option>{/each}
					</select>
				</div>
			</div>
			<div class="inline-fields sub">
				<div class="field">
					<label for="sl-{q.id}">Beschriftung links</label>
					<input id="sl-{q.id}" type="text" placeholder="z. B. Schlecht" bind:value={q.minLabel} />
				</div>
				<div class="field">
					<label for="sr-{q.id}">Beschriftung rechts</label>
					<input id="sr-{q.id}" type="text" placeholder="z. B. Sehr gut" bind:value={q.maxLabel} />
				</div>
			</div>
		{:else if q.type === 'text' || q.type === 'paragraph'}
			<div class="inline-fields">
				<NumberField label="Min. Zeichen" min={0} step={1} bind:value={q.minLength} />
				<NumberField label="Max. Zeichen" min={1} step={1} bind:value={q.maxLength} />
			</div>
		{:else if q.type === 'number'}
			<div class="inline-fields">
				<NumberField label="Minimum" bind:value={q.min} />
				<NumberField label="Maximum" bind:value={q.max} />
			</div>
			<div class="sub"><Switch label="Nur ganze Zahlen" bind:checked={q.integer} /></div>
		{:else if q.type === 'date'}
			<div class="inline-fields">
				<div class="field">
					<label for="dmin-{q.id}">Frühestes Datum</label>
					<input
						id="dmin-{q.id}"
						type="date"
						value={q.minDate ?? ''}
						oninput={(e) => (q.minDate = e.currentTarget.value || undefined)}
					/>
				</div>
				<div class="field">
					<label for="dmax-{q.id}">Spätestes Datum</label>
					<input
						id="dmax-{q.id}"
						type="date"
						value={q.maxDate ?? ''}
						oninput={(e) => (q.maxDate = e.currentTarget.value || undefined)}
					/>
				</div>
			</div>
			<p class="small muted sub">
				Leer gelassen gilt {formatIsoDate(DATE_MIN)} bis {formatIsoDate(DATE_MAX)}.
			</p>
		{/if}
		{#if problem}
			<p class="small error-text" role="alert">
				{problem} Änderungen werden erst gespeichert, wenn das behoben ist.
			</p>
		{/if}
	</div>

	<div class="q-tools">
		<button
			class="btn icon ghost sm"
			title="Nach oben"
			aria-label="Nach oben"
			disabled={index === 0}
			onclick={() => editor.move(index, -1)}
		>
			↑
		</button>
		<button
			class="btn icon ghost sm"
			title="Nach unten"
			aria-label="Nach unten"
			disabled={index === editor.questions.length - 1}
			onclick={() => editor.move(index, 1)}
		>
			↓
		</button>
		<button class="btn ghost sm" onclick={() => editor.duplicate(index)}>Duplizieren</button>
		<button class="btn ghost sm danger" onclick={() => editor.remove(index)}>Löschen</button>
		<button class="btn ghost sm" onclick={() => onInsert(index + 1)}>+ Darunter einfügen</button>
		<span class="spacer"></span>
		{#if q.type !== 'statement' && q.type !== 'section'}
			<Switch label="Pflichtfrage" bind:checked={q.required} />
		{/if}
		<button class="btn sm" onclick={() => (editor.active = null)}>Fertig</button>
	</div>
</div>
