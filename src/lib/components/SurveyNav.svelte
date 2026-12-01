<script lang="ts">
	import { resolve } from '$app/paths';

	let { id, active, responses }: { id: string; active: 'edit' | 'results'; responses: number } =
		$props();
</script>

<!-- The same two tabs in the editor and in the results, so you always know where you are. -->
<nav class="tabs" aria-label="Umfrage">
	<a
		class="tab"
		class:active={active === 'edit'}
		aria-current={active === 'edit' ? 'page' : undefined}
		href={resolve('/(app)/surveys/[id]/edit', { id })}
	>
		Fragen
	</a>
	<a
		class="tab"
		class:active={active === 'results'}
		aria-current={active === 'results' ? 'page' : undefined}
		href={resolve('/(app)/surveys/[id]/results', { id })}
	>
		Antworten ({responses})
	</a>
</nav>
