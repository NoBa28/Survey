<script lang="ts">
	import type { SurveyStatus } from '#lib/survey/schema.ts';
	let { status }: { status: SurveyStatus } = $props();
	const labels: Record<SurveyStatus, string> = {
		draft: 'Entwurf',
		open: 'Aktiv',
		closed: 'Geschlossen'
	};
</script>

<span class="badge {status}">{labels[status]}</span>
