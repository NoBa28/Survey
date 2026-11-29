<script lang="ts">
	import Modal from '#lib/ui/Modal.svelte';
	import { TYPES } from '#lib/survey/logic.ts';
	import type { QuestionType } from '#lib/survey/schema.ts';

	let { open = $bindable(false), onPick }: { open?: boolean; onPick: (t: QuestionType) => void } =
		$props();
	const entries = Object.entries(TYPES) as [QuestionType, (typeof TYPES)[QuestionType]][];
</script>

<Modal bind:open title="Element hinzufügen">
	<div class="type-menu">
		{#each entries as [type, info] (type)}
			<button
				onclick={() => {
					open = false;
					onPick(type);
				}}
			>
				<span class="ico">{info.icon}</span>{info.label}
			</button>
		{/each}
	</div>
</Modal>
