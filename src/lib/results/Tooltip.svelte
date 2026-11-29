<script lang="ts">
	import { tip } from './tooltip.svelte.ts';
	let el: HTMLDivElement | undefined = $state();
	const left = $derived(
		Math.min(
			tip.x + 12,
			(typeof window === 'undefined' ? 1e9 : window.innerWidth) - (el?.offsetWidth ?? 0) - 8
		)
	);
</script>

{#if tip.text}
	<div class="tip" role="tooltip" bind:this={el} style:left="{left}px" style:top="{tip.y - 34}px">
		{tip.text}
	</div>
{/if}
