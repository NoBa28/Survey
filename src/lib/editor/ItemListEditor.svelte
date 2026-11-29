<script lang="ts">
	import { uid } from '#lib/survey/logic.ts';
	import type { Option } from '#lib/survey/schema.ts';
	import { focusLater } from './editor.svelte.ts';

	let {
		items,
		marker,
		addLabel
	}: { items: Option[]; marker: (index: number) => string; addLabel: string } = $props();

	function insertAfter(k: number, labels: string[] = ['']) {
		const added = labels.map((label) => ({ id: uid(6), label }));
		items.splice(k + 1, 0, ...added);
		focusLater('opt-' + added[added.length - 1].id);
	}

	function onKeydown(e: KeyboardEvent, k: number) {
		const input = e.currentTarget as HTMLInputElement;
		if (e.key === 'Enter') {
			e.preventDefault();
			insertAfter(k);
		} else if (e.key === 'Backspace' && !input.value && items.length > 1) {
			e.preventDefault();
			items.splice(k, 1);
			focusLater('opt-' + items[Math.max(0, k - 1)].id);
		}
	}

	// Pasting several lines creates several options
	function onPaste(e: ClipboardEvent, k: number) {
		const text = e.clipboardData?.getData('text') ?? '';
		if (!text.includes('\n')) return;
		e.preventDefault();
		const lines = text
			.split(/\r?\n/)
			.map((l) => l.trim())
			.filter(Boolean);
		if (!lines.length) return;
		items[k].label = lines.shift()!;
		if (lines.length) insertAfter(k, lines);
	}
</script>

{#each items as o, k (o.id)}
	<div class="opt-row">
		<span class="marker" aria-hidden="true">{marker(k)}</span>
		<input
			type="text"
			id="opt-{o.id}"
			aria-label="{addLabel} {k + 1}"
			bind:value={o.label}
			onkeydown={(e) => onKeydown(e, k)}
			onpaste={(e) => onPaste(e, k)}
		/>
		<button
			class="btn icon ghost sm"
			aria-label="Nach oben"
			disabled={k === 0}
			onclick={() => {
				const [x] = items.splice(k, 1);
				items.splice(k - 1, 0, x);
			}}
		>
			↑
		</button>
		<button
			class="btn icon ghost sm"
			aria-label="Entfernen"
			disabled={items.length <= 1}
			onclick={() => items.splice(k, 1)}
		>
			✕
		</button>
	</div>
{/each}
<div class="row add-opt">
	<button
		class="btn sm ghost"
		onclick={() => insertAfter(items.length - 1, [`${addLabel} ${items.length + 1}`])}
	>
		+ {addLabel} hinzufügen
	</button>
</div>
