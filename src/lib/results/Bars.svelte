<script lang="ts">
	import { share, type BarItem } from '#lib/survey/stats.ts';
	import { hover } from './tooltip.svelte.ts';

	let { items, total }: { items: BarItem[]; total: number } = $props();
	const max = $derived(Math.max(1, ...items.map((x) => x.n)));
</script>

<div class="bars">
	{#each items as x, i (i)}
		<div class="row-hit" {...hover(`${x.label}: ${x.n} (${share(x.n, total)} %)`)}>
			<div class="lbl">{x.label}</div>
			<div class="track">
				{#if x.n > 0}<div class="fill" style:width="{(x.n / max) * 100}%"></div>{/if}
			</div>
			<div class="num">{x.n} · {share(x.n, total)} %</div>
		</div>
	{/each}
</div>
