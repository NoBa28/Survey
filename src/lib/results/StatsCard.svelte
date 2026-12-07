<script lang="ts">
	import type { InputQuestion } from '#lib/survey/logic.ts';
	import { questionStats, share, type TextEntry } from '#lib/survey/stats.ts';
	import type { StoredResponse } from '#lib/survey/schema.ts';
	import { fmtNum, plural } from '#lib/ui/theme.ts';
	import Bars from './Bars.svelte';
	import { hover } from './tooltip.svelte.ts';

	let {
		q,
		responses,
		label,
		href
	}: {
		q: InputQuestion;
		responses: StoredResponse[];
		/** Name of the response at this index (none: answers are shown without a name). */
		label?: (r: number) => string;
		/** Link to the response at this index in the individual view. */
		href: (r: number) => string;
	} = $props();
	const s = $derived(questionStats(q, responses));
</script>

{#snippet textList(values: TextEntry[])}
	<div class="text-answers">
		{#each values.toReversed() as v, i (i)}
			<div>
				{#if label}
					<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href() returns a resolved path -->
					<a class="who" href={href(v.r)}>{label(v.r)}</a>
				{/if}
				<span class="what">{v.text}</span>
			</div>
		{/each}
	</div>
{/snippet}

<section class="card">
	<div class="row">
		<h3 class="grow">{q.title || '(ohne Titel)'}</h3>
		<span class="small muted">{plural(s.n, 'Antwort', 'Antworten')}</span>
	</div>
	{#if !s.n}
		<p class="muted">Noch keine Antworten.</p>
	{:else if s.kind === 'options'}
		{#if s.multi}<p class="small muted tight">
				Mehrfachauswahl – Prozent bezogen auf Antwortende.
			</p>{/if}
		<Bars items={s.bars} total={s.n} />
		{#if s.others.length}
			<div class="field-label others-label">Sonstiges</div>
			{@render textList(s.others)}
		{/if}
	{:else if s.kind === 'numeric-scale'}
		<div class="stat-line">
			<div><b>{fmtNum(s.avg, 2)}</b> <span class="muted">Ø (von {s.maxValue})</span></div>
			{#if s.nps}
				<div>
					<b>{s.nps.score}</b> <span class="muted">NPS</span>
					<div class="small muted">
						{share(s.nps.promoters, s.n)} % Promotoren · {share(s.nps.passives, s.n)} % Passive ·
						{share(s.nps.detractors, s.n)} % Kritiker
					</div>
				</div>
			{/if}
		</div>
		<Bars items={s.bars} total={s.n} />
	{:else if s.kind === 'ranking'}
		<p class="small muted tight">Sortiert nach durchschnittlichem Rang (1 = am wichtigsten).</p>
		<table class="data">
			<thead><tr><th>#</th><th>Option</th><th class="n">Ø Rang</th></tr></thead>
			<tbody>
				{#each s.rows as r, i (i)}
					<tr><td>{i + 1}</td><td>{r.label}</td><td class="n">{fmtNum(r.avg, 2)}</td></tr>
				{/each}
			</tbody>
		</table>
	{:else if s.kind === 'matrix'}
		<div class="table-wrap">
			<table class="data">
				<thead>
					<tr>
						<th></th>
						{#each s.columns as c, i (i)}<th class="center">{c}</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each s.rows as r, ri (ri)}
						<tr>
							<th class="row-head">{r.label}</th>
							{#each r.counts as c, k (k)}
								{@const p = r.total ? c / r.total : 0}
								<td
									class="heat"
									style:background="color-mix(in srgb, var(--accent) {Math.round(p * 70)}%,
									transparent)"
									style:color={p > 0.45 ? '#fff' : 'inherit'}
									{...hover(`${r.label} – ${s.columns[k]}: ${c} (${share(c, r.total)} %)`)}
								>
									{share(c, r.total)} %
								</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else if s.kind === 'number'}
		<div class="stat-line">
			{#each [['Ø', s.avg], ['Median', s.median], ['Min', s.min], ['Max', s.max]] as [l, v] (l)}
				<div><b>{fmtNum(v as number, 2)}</b> <span class="muted">{l}</span></div>
			{/each}
		</div>
		{@render textList(s.values)}
	{:else}
		{@render textList(s.values)}
	{/if}
</section>
