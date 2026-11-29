<script lang="ts">
	import type { Option } from '#lib/survey/schema.ts';

	let { options, value = $bindable() }: { options: Option[]; value?: string[] } = $props();

	const byId = $derived(new Map(options.map((o) => [o.id, o])));
	const order = $derived(value ?? options.map((o) => o.id));
	let dragFrom: number | null = $state(null);

	function moveTo(from: number, to: number) {
		const arr = order.slice();
		const [m] = arr.splice(from, 1);
		arr.splice(to, 0, m);
		value = arr;
	}
</script>

<ol class="rank-list">
	{#each order as id, i (id)}
		<li
			class="rank-item"
			class:dragging={dragFrom === i}
			draggable="true"
			ondragstart={(e) => {
				dragFrom = i;
				if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
			}}
			ondragend={() => (dragFrom = null)}
			ondragover={(e) => e.preventDefault()}
			ondrop={(e) => {
				e.preventDefault();
				if (dragFrom !== null && dragFrom !== i) moveTo(dragFrom, i);
				dragFrom = null;
			}}
		>
			<span class="pos">{i + 1}</span>
			<span class="lbl">{byId.get(id)?.label}</span>
			<button
				type="button"
				class="btn icon sm"
				aria-label="{byId.get(id)?.label} nach oben"
				disabled={i === 0}
				onclick={() => moveTo(i, i - 1)}
			>
				↑
			</button>
			<button
				type="button"
				class="btn icon sm"
				aria-label="{byId.get(id)?.label} nach unten"
				disabled={i === order.length - 1}
				onclick={() => moveTo(i, i + 1)}
			>
				↓
			</button>
		</li>
	{/each}
</ol>
{#if !value}
	<div class="row small muted rank-hint">
		Ziehen oder Pfeile verwenden, um zu sortieren.
		<button type="button" class="btn sm" onclick={() => (value = order.slice())}>
			Reihenfolge übernehmen
		</button>
	</div>
{/if}
