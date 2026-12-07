<script lang="ts">
	import { OTHER, dateRange, otherKey, scaleRange, type InputQuestion } from '#lib/survey/logic.ts';
	import type { Answers } from '#lib/survey/schema.ts';
	import RankingInput from './RankingInput.svelte';

	let { q, answers, labelId }: { q: InputQuestion; answers: Answers; labelId: string } = $props();

	const name = $derived('a-' + q.id);

	function set(v: Answers[string] | undefined) {
		if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) delete answers[q.id];
		else answers[q.id] = v;
	}

	const selected = $derived.by(() => {
		const v = answers[q.id];
		return Array.isArray(v) ? v : typeof v === 'string' ? [v] : [];
	});

	function toggle(id: string, on: boolean, multi: boolean) {
		if (!multi) return set(on ? id : undefined);
		set(on ? [...selected.filter((x) => x !== id), id] : selected.filter((x) => x !== id));
	}

	let hoverStars = $state(0);
	const otherText = {
		get value() {
			const t = answers[otherKey(q.id)];
			return typeof t === 'string' ? t : '';
		},
		set value(v: string) {
			if (v) answers[otherKey(q.id)] = v;
			else delete answers[otherKey(q.id)];
		}
	};
</script>

{#if q.type === 'text' || q.type === 'email'}
	<input
		type={q.type === 'email' ? 'email' : 'text'}
		aria-labelledby={labelId}
		placeholder="Ihre Antwort"
		maxlength={q.type === 'text' ? (q.maxLength ?? 500) : 320}
		autocomplete={q.type === 'email' ? 'email' : 'off'}
		value={(answers[q.id] as string) ?? ''}
		oninput={(e) => set(e.currentTarget.value)}
	/>
{:else if q.type === 'paragraph'}
	<textarea
		rows="4"
		aria-labelledby={labelId}
		placeholder="Ihre Antwort"
		maxlength={q.maxLength ?? 10000}
		value={(answers[q.id] as string) ?? ''}
		oninput={(e) => set(e.currentTarget.value)}></textarea>
{:else if q.type === 'number'}
	<input
		type="number"
		class="short-input"
		aria-labelledby={labelId}
		step={q.integer ? 1 : 'any'}
		min={q.min ?? undefined}
		max={q.max ?? undefined}
		value={answers[q.id] ?? ''}
		oninput={(e) => set(e.currentTarget.value === '' ? undefined : Number(e.currentTarget.value))}
	/>
{:else if q.type === 'date'}
	<input
		type="date"
		class="short-input"
		aria-labelledby={labelId}
		min={dateRange(q)[0]}
		max={dateRange(q)[1]}
		value={answers[q.id] ?? ''}
		oninput={(e) => set(e.currentTarget.value)}
	/>
{:else if q.type === 'choice' || q.type === 'checkbox'}
	{@const multi = q.type === 'checkbox'}
	<div role={multi ? 'group' : 'radiogroup'} aria-labelledby={labelId}>
		{#each q.options as o (o.id)}
			<label class="opt">
				<input
					type={multi ? 'checkbox' : 'radio'}
					{name}
					checked={selected.includes(o.id)}
					onchange={(e) => toggle(o.id, e.currentTarget.checked, multi)}
				/>
				<span>{o.label}</span>
			</label>
		{/each}
		{#if q.allowOther}
			<label class="opt">
				<input
					type={multi ? 'checkbox' : 'radio'}
					{name}
					aria-label="Sonstiges"
					checked={selected.includes(OTHER)}
					onchange={(e) => toggle(OTHER, e.currentTarget.checked, multi)}
				/>
				<span>Sonstiges:</span>
				<input
					type="text"
					class="other-input"
					maxlength="1000"
					aria-label="Sonstiges, bitte angeben"
					bind:value={otherText.value}
					oninput={(e) => {
						if (e.currentTarget.value && !selected.includes(OTHER)) toggle(OTHER, true, multi);
					}}
				/>
			</label>
		{/if}
		{#if !multi && !q.required && selected.length}
			<button type="button" class="btn ghost sm clear-btn" onclick={() => set(undefined)}>
				Auswahl löschen
			</button>
		{/if}
	</div>
{:else if q.type === 'dropdown'}
	<select
		class="dropdown"
		aria-labelledby={labelId}
		value={answers[q.id] ?? ''}
		onchange={(e) => set(e.currentTarget.value || undefined)}
	>
		<option value="">Bitte wählen …</option>
		{#each q.options as o (o.id)}<option value={o.id}>{o.label}</option>{/each}
		{#if q.allowOther}<option value={OTHER}>Sonstiges …</option>{/if}
	</select>
	{#if answers[q.id] === OTHER}
		<input
			type="text"
			class="dropdown other-below"
			placeholder="Bitte angeben"
			aria-label="Sonstiges, bitte angeben"
			bind:value={otherText.value}
		/>
	{/if}
{:else if q.type === 'rating'}
	{@const max = q.max ?? 5}
	{@const current = (answers[q.id] as number) ?? 0}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div onmouseleave={() => (hoverStars = 0)}>
		<div class="stars" role="radiogroup" aria-labelledby={labelId}>
			{#each { length: max }, i (i)}
				<label
					class:on={i < (hoverStars || current)}
					title="{i + 1} von {max}"
					onmouseenter={() => (hoverStars = i + 1)}
				>
					<input
						type="radio"
						{name}
						checked={current === i + 1}
						aria-label="{i + 1} von {max} Sternen"
						onchange={() => set(i + 1)}
					/>
					<span aria-hidden="true">★</span>
				</label>
			{/each}
		</div>
	</div>
{:else if q.type === 'scale'}
	{@const [min, max] = scaleRange(q)}
	<div class="scale" role="radiogroup" aria-labelledby={labelId}>
		{#each { length: max - min + 1 }, i (i)}
			<label>
				<input
					type="radio"
					{name}
					checked={answers[q.id] === min + i}
					onchange={() => set(min + i)}
				/>
				<span>{min + i}</span>
			</label>
		{/each}
	</div>
	{#if q.minLabel || q.maxLabel}
		<div class="scale-labels"><span>{q.minLabel}</span><span>{q.maxLabel}</span></div>
	{/if}
{:else if q.type === 'ranking'}
	<RankingInput
		options={q.options}
		bind:value={() => answers[q.id] as string[] | undefined, (v) => set(v)}
	/>
{:else if q.type === 'matrix'}
	{@const grid = (answers[q.id] as Record<string, string>) ?? {}}
	<div class="table-wrap">
		<table class="matrix">
			<thead>
				<tr>
					<th></th>{#each q.columns as c (c.id)}<th scope="col">{c.label}</th>{/each}
				</tr>
			</thead>
			<tbody>
				{#each q.rows as r (r.id)}
					<tr>
						<th scope="row">{r.label}</th>
						{#each q.columns as c (c.id)}
							<td>
								<!-- the column name is visible only on small screens, where rows are stacked -->
								<label>
									<input
										type="radio"
										name="{name}-{r.id}"
										aria-label="{r.label}: {c.label}"
										checked={grid[r.id] === c.id}
										onchange={() => set({ ...grid, [r.id]: c.id })}
									/>
									<span class="matrix-col" aria-hidden="true">{c.label}</span>
								</label>
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
{/if}
