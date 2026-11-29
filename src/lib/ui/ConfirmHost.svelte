<script lang="ts">
	import Modal from './Modal.svelte';
	import { confirmState } from './confirm.svelte.ts';

	const open = $derived(!!confirmState.current);

	function finish(result: boolean) {
		confirmState.current?.resolve(result);
		confirmState.current = null;
	}
</script>

<Modal
	bind:open={
		() => open,
		(v) => {
			if (!v) finish(false);
		}
	}
>
	<p>{confirmState.current?.message}</p>
	<div class="row" style="justify-content: flex-end; margin-top: 1rem">
		<button class="btn" onclick={() => finish(false)}>Abbrechen</button>
		<button class="btn primary" onclick={() => finish(true)}>{confirmState.current?.ok}</button>
	</div>
</Modal>
