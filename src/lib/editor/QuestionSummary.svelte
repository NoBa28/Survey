<script lang="ts">
	import { TYPES } from '#lib/survey/logic.ts';
	import type { Question } from '#lib/survey/schema.ts';

	let { q, number, onOpen }: { q: Question; number: number | null; onOpen: () => void } = $props();
	const t = $derived(TYPES[q.type]);
	const options = $derived('options' in q ? q.options : []);
</script>

<div
	class="card q-card"
	class:section-card={q.type === 'section'}
	tabindex="0"
	role="button"
	aria-label="{t.label}: {q.title || 'ohne Titel'} bearbeiten"
	onclick={onOpen}
	onkeydown={(e) => {
		if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			onOpen();
		}
	}}
>
	<div class="q-summary">
		{#if number}<span class="muted">{number}.</span>{/if}
		<span class="t">
			{#if q.title}{q.title}{:else}<span class="muted">(ohne Titel)</span>{/if}
			{#if 'required' in q && q.required}<span class="req"> *</span>{/if}
		</span>
		<span class="q-type-chip">{t.icon} {t.label}</span>
	</div>
	{#if options.length}
		<div class="small muted q-sub">
			{options
				.slice(0, 5)
				.map((o) => o.label)
				.join(' · ')}{options.length > 5 ? ' …' : ''}
		</div>
	{/if}
</div>
