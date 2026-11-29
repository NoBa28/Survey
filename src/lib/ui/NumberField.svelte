<script lang="ts">
	let {
		value = $bindable(),
		label,
		min,
		max,
		step
	}: {
		value?: number | null;
		label: string;
		min?: number;
		max?: number;
		step?: number | 'any';
	} = $props();
	const uidStr = Math.random().toString(36).slice(2, 8);
</script>

<div class="field">
	<label for="num-{uidStr}">{label}</label>
	<input
		id="num-{uidStr}"
		type="number"
		{min}
		{max}
		step={step ?? 'any'}
		value={value ?? ''}
		oninput={(e) => {
			const v = e.currentTarget.value;
			value = v === '' || isNaN(Number(v)) ? undefined : Number(v);
		}}
	/>
</div>
