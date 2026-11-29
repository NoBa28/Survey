<script lang="ts">
	import type { LayoutProps } from './$types';
	let { children }: LayoutProps = $props();
</script>

<main class="auth container">
	<div class="brand auth-brand"><span class="logo" aria-hidden="true">✓</span> Umfragen</div>
	{@render children()}
</main>
