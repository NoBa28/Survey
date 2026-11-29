<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Modal from '#lib/ui/Modal.svelte';
	import { toast } from '#lib/ui/toast.svelte.ts';
	import type { SurveyStatus } from '#lib/survey/schema.ts';

	let {
		open = $bindable(false),
		id,
		status,
		onPublish
	}: {
		open?: boolean;
		id: string;
		status: SurveyStatus;
		onPublish?: () => Promise<void>;
	} = $props();

	const path = $derived(resolve('/s/[id]', { id }));
	const url = $derived(`${page.url.origin}${path}`);
	let input: HTMLInputElement | undefined = $state();

	async function copy() {
		try {
			await navigator.clipboard.writeText(url);
			toast('Link kopiert');
		} catch {
			// The clipboard needs HTTPS – select the link so it can be copied by hand
			input?.select();
			toast('Bitte mit Strg+C kopieren');
		}
	}
</script>

<Modal bind:open title="Umfrage teilen">
	{#if status !== 'open'}
		<div class="card notice">
			<p>
				{status === 'draft'
					? 'Diese Umfrage ist noch ein Entwurf. Wer dem Link folgt, kann sie erst nach dem Veröffentlichen ausfüllen.'
					: 'Diese Umfrage ist geschlossen und nimmt keine Antworten an.'}
			</p>
			{#if onPublish}
				<button class="btn primary" onclick={onPublish}>
					{status === 'draft' ? 'Jetzt veröffentlichen' : 'Wieder öffnen'}
				</button>
			{/if}
		</div>
	{/if}
	<div class="field">
		<label for="share-link">Link zur Umfrage – ausfüllen ist ohne Konto möglich</label>
		<div class="copy-row">
			<input
				id="share-link"
				type="text"
				readonly
				value={url}
				bind:this={input}
				onfocus={(e) => e.currentTarget.select()}
			/>
			<button class="btn" onclick={copy}>Kopieren</button>
		</div>
	</div>
	<div class="row" style="margin-top: 1rem">
		<a class="btn" href={path} target="_blank" rel="noopener">Öffnen</a>
		<span class="spacer"></span>
		<button class="btn" onclick={() => (open = false)}>Schliessen</button>
	</div>
</Modal>
