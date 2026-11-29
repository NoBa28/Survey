<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import Toasts from '#lib/ui/Toasts.svelte';
	import ConfirmHost from '#lib/ui/ConfirmHost.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Umfragen</title>
</svelte:head>

{@render children()}
<Toasts />
<ConfirmHost />
