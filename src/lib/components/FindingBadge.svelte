<script lang="ts">
	import type { FindingSeverity } from '#lib/analysis/lint.ts';
	import { AlertCircle, AlertTriangle, Info } from '@lucide/svelte';

	interface Props {
		severity: FindingSeverity;
		count?: number;
		compact?: boolean;
	}
	let { severity, count, compact = false }: Props = $props();

	let classes = $derived(
		severity === 'error'
			? 'bg-red-500/15 text-red-700 border-red-500/30 dark:text-red-300'
			: severity === 'warn'
				? 'bg-amber-500/15 text-amber-800 border-amber-500/30 dark:text-amber-300'
				: 'bg-sky-500/15 text-sky-700 border-sky-500/30 dark:text-sky-300'
	);
</script>

<span
	class="inline-flex items-center gap-1 rounded border font-medium leading-none {classes} {compact ? 'px-1 py-0.5 text-[10px]' : 'px-1.5 py-0.5 text-[11px]'}"
>
	{#if severity === 'error'}
		<AlertCircle class="h-2.5 w-2.5 shrink-0" />
	{:else if severity === 'warn'}
		<AlertTriangle class="h-2.5 w-2.5 shrink-0" />
	{:else}
		<Info class="h-2.5 w-2.5 shrink-0" />
	{/if}
	{#if count !== undefined}
		<span class="tabular-nums">{count}</span>
	{:else}
		<span class="capitalize">{severity}</span>
	{/if}
</span>
