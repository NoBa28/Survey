<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';

	// `children`: context (survey title, tabs). `status`: always visible indicators.
	// `actions`: buttons that collapse into a menu on small screens (see app.css, "Top bar").
	let { children, status, actions }: { children?: Snippet; status?: Snippet; actions?: Snippet } =
		$props();

	let open = $state(false);
	let header: HTMLElement | undefined = $state();
	let toggle: HTMLButtonElement | undefined = $state();

	// Close the menu whenever the page changes.
	$effect(() => {
		void page.url.href;
		open = false;
	});

	// A click outside the bar, or on an entry in the menu, closes the menu; the entry's own
	// handler still runs. The event path is used because the clicked node (e.g. the toggle
	// icon) may already have been replaced in the DOM by the time this handler runs.
	function onWindowClick(e: MouseEvent) {
		if (!open || !header) return;
		const path = e.composedPath();
		const onEntry = path.some(
			(n) => n instanceof Element && n.matches('.topbar-menu a, .topbar-menu button')
		);
		if (!path.includes(header) || onEntry) open = false;
	}

	function onWindowKey(e: KeyboardEvent) {
		if (open && e.key === 'Escape') {
			open = false;
			toggle?.focus();
		}
	}
</script>

<svelte:window onclick={onWindowClick} onkeydown={onWindowKey} />

<header class="topbar" class:has-context={!!children} bind:this={header}>
	<a class="brand" href={resolve('/(app)/surveys')} aria-label="Umfragen">
		<span class="logo" aria-hidden="true">✓</span>
		<span class="brand-text">Umfragen</span>
	</a>
	{@render children?.()}
	<span class="spacer"></span>
	{@render status?.()}
	<button
		bind:this={toggle}
		type="button"
		class="btn ghost menu-toggle"
		aria-expanded={open}
		aria-controls="topbar-menu"
		aria-label={open ? 'Menü schliessen' : 'Menü öffnen'}
		onclick={() => (open = !open)}
	>
		<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
			{#if open}
				<path d="M6 6l12 12M18 6L6 18" />
			{:else}
				<path d="M4 7h16M4 12h16M4 17h16" />
			{/if}
		</svg>
	</button>
	<div class="topbar-menu" class:open id="topbar-menu">
		{@render actions?.()}
		{#if page.data.user}
			<form method="post" action="/logout">
				<button class="btn ghost sm">Abmelden</button>
			</form>
		{/if}
	</div>
</header>
