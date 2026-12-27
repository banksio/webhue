<script lang="ts">
	import { settings } from '#lib/stores/settings.svelte.ts';
	import { formatAbsoluteTime, formatRelativeTime } from '#lib/utils/format.ts';

	interface Props {
		value: string | Date | undefined | null;
		class?: string;
	}
	let { value, class: className = '' }: Props = $props();

	let text = $derived(
		settings.timeMode === 'relative' ? formatRelativeTime(value) : formatAbsoluteTime(value)
	);
	let title = $derived(
		`${formatAbsoluteTime(value)} (click to switch relative/absolute)`
	);
</script>

<button
	type="button"
	onclick={() => settings.toggleTimeMode()}
	{title}
	class="cursor-pointer font-mono text-left hover:underline {className}"
>
	{text}
</button>
