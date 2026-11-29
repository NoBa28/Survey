<script lang="ts">
	import { resolve } from '$app/paths';
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
</script>

<svelte:head><title>Anmelden – Umfragen</title></svelte:head>

<h1>Anmelden</h1>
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
		<label for="email">E-Mail</label>
		<input
			id="email"
			name="email"
			type="email"
			required
			autocomplete="username"
			value={form?.email ?? ''}
		/>
	</div>
	<div class="field">
		<label for="password">Passwort</label>
		<input id="password" name="password" type="password" required autocomplete="current-password" />
	</div>
	<button class="btn primary wide" disabled={busy}>Anmelden</button>
	{#if form?.message}<div class="error-text" role="alert">{form.message}</div>{/if}
</form>
{#if data.canRegister}
	<p class="muted center">
		Noch kein Konto? <a href={resolve('/(auth)/register')}>Registrieren</a>
	</p>
{/if}
