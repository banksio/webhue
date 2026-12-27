<script lang="ts">
	import type { TraceCause } from '#lib/analysis/trace.ts';
	import { nodeHref, nodeTypeColor } from '#lib/utils/format.ts';
	import RelativeTime from './RelativeTime.svelte';
	import { AlertTriangle, ArrowRight, Repeat } from '@lucide/svelte';

	interface Props {
		cause: TraceCause;
	}
	let { cause }: Props = $props();
</script>

<div class="rounded border border-zinc-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
	<div class="flex flex-wrap items-center justify-between gap-2 pb-2">
		<div class="flex flex-wrap items-center gap-2">
			<a
				href={nodeHref(cause.automationKey)}
				class="font-semibold text-zinc-900 hover:text-blue-600 hover:underline dark:text-zinc-100 dark:hover:text-blue-400"
			>
				{cause.automationName}
			</a>
			<span class="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase {cause.status === 'disabled'
				? 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
				: cause.kind === 'v2'
					? 'bg-pink-500/15 text-pink-700 dark:text-pink-300'
					: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'}">
				{cause.kind === 'v2' ? 'v2 automation' : cause.status ?? cause.kind}
			</span>
			{#if cause.isOrphanOwner}
				<span class="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
					<AlertTriangle class="h-2.5 w-2.5" />
					Orphan owner
				</span>
			{/if}
			{#if cause.isLoop}
				<span class="inline-flex items-center gap-1 rounded bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300">
					<Repeat class="h-2.5 w-2.5" />
					Loop
				</span>
			{/if}
		</div>
		<div class="flex items-center gap-3 text-[11px] text-zinc-500">
			{#if cause.timestriggered !== undefined}
				<span>Triggered {cause.timestriggered}×</span>
			{/if}
			{#if cause.lasttriggered}
				<span>Last: <RelativeTime value={cause.lasttriggered} class="text-zinc-700 dark:text-zinc-300" /></span>
			{/if}
		</div>
	</div>

	<div class="flex flex-wrap items-center gap-1.5">
		{#each cause.steps as step, i}
			{@const color = nodeTypeColor(step.type as never)}
			<a
				href={nodeHref(step.nodeKey)}
				title={step.detail ?? step.nodeKey}
				class="inline-flex max-w-full items-center gap-1.5 rounded border px-2 py-1 hover:border-blue-400 {color.border} bg-zinc-50 dark:bg-zinc-950"
			>
				<span class="rounded px-1 py-0.25 text-[9px] font-bold uppercase {color.badge}">
					{color.label}
				</span>
				<span class="truncate font-medium text-zinc-900 dark:text-zinc-100">{step.label}</span>
			</a>
			{#if i < cause.steps.length - 1}
				<ArrowRight class="h-3.5 w-3.5 shrink-0 text-zinc-400" />
			{/if}
		{/each}
	</div>

	<div class="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-1.5 text-[11px] dark:border-zinc-800/80">
		<span class="text-zinc-600 dark:text-zinc-400">
			Effect: <span class="font-mono text-zinc-800 dark:text-zinc-200">{cause.effect}</span>
		</span>
		<a
			href="#/graph?focus={encodeURIComponent(cause.automationKey)}"
			class="text-blue-600 hover:underline dark:text-blue-400"
		>
			Show in graph →
		</a>
	</div>
</div>
