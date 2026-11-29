<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';

	let { children, actions }: { children?: Snippet; actions?: Snippet } = $props();
</script>

<header class="topbar">
	<a class="brand" href={resolve('/(app)/surveys')}>
		<span class="logo" aria-hidden="true">✓</span> Umfragen
	</a>
	{@render children?.()}
	<span class="spacer"></span>
	{@render actions?.()}
	{#if page.data.user}
		<form method="post" action="/logout">
			<button class="btn ghost sm">Abmelden</button>
		</form>
	{/if}
</header>
