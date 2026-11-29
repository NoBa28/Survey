<script lang="ts">
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	let busy = $state(false);
</script>

<svelte:head><title>Registrieren – Umfragen</title></svelte:head>

<h1>Konto erstellen</h1>
<form
	method="post"
	class="card stack"
	use:enhance={() => {
		busy = true;
		return async ({ update }) => {
			await update();
			busy = false;
		};
	}}
>
	<div class="field">
		<label for="name">Name</label>
		<input id="name" name="name" required autocomplete="name" value={form?.name ?? ''} />
	</div>
	<div class="field">
		<label for="email">E-Mail</label>
		<input
			id="email"
			name="email"
			type="email"
			required
			autocomplete="email"
			value={form?.email ?? ''}
		/>
	</div>
	<div class="field">
		<label for="password">Passwort (min. 8 Zeichen)</label>
		<input
			id="password"
			name="password"
			type="password"
			required
			minlength="8"
			autocomplete="new-password"
		/>
	</div>
	<button class="btn primary wide" disabled={busy}>Registrieren</button>
	{#if form?.message}<div class="error-text" role="alert">{form.message}</div>{/if}
</form>
<p class="muted center">Bereits registriert? <a href={resolve('/(auth)/login')}>Anmelden</a></p>
