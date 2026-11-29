<script lang="ts">
	let {
		checked = $bindable(),
		label,
		title
	}: { checked?: boolean; label?: string; title?: string } = $props();
</script>

<label class="switch" {title}>
	<input
		type="checkbox"
		aria-label={label ? undefined : title}
		checked={!!checked}
		onchange={(e) => (checked = e.currentTarget.checked || undefined)}
	/>
	{#if label}<span>{label}</span>{/if}
</label>
