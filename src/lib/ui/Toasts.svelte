<script lang="ts">
	import { toasts } from './toast.svelte.ts';
</script>

{#each toasts as t (t.id)}
	<div class="toast" role="status">{t.message}</div>
{/each}
