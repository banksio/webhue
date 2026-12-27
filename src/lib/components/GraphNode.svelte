<script lang="ts">
	import { Handle, Position, type NodeProps } from '@xyflow/svelte';
	import type { HueFlowNode } from '#lib/analysis/graph.ts';
	import { nodeTypeColor } from '#lib/utils/format.ts';

	let { data }: NodeProps<HueFlowNode> = $props();
	let color = $derived(nodeTypeColor(data.kind));
</script>

<Handle type="target" position={Position.Left} class="!h-2 !w-2 !bg-zinc-400" />
<div
	class="w-[192px] rounded border bg-white px-2.5 py-1.5 shadow-xs transition dark:bg-zinc-900 {data.isFocus
		? 'border-blue-500 ring-2 ring-blue-500/40'
		: data.missing
			? 'border-dashed border-red-500/70'
			: color.border} {data.status === 'disabled' ? 'opacity-60' : ''}"
>
	<div class="flex items-center justify-between gap-1">
		<span class="rounded px-1 py-0.25 text-[9px] font-bold uppercase tracking-wide {color.badge}">
			{color.label}
		</span>
		<span class="flex items-center gap-1">
			{#if data.errors > 0}
				<span class="rounded bg-red-500 px-1 text-[9px] font-bold text-white">{data.errors}</span>
			{/if}
			{#if data.warns > 0}
				<span class="rounded bg-amber-500 px-1 text-[9px] font-bold text-zinc-950">{data.warns}</span>
			{/if}
			{#if data.missing}
				<span class="text-[9px] font-semibold uppercase text-red-500">missing</span>
			{/if}
		</span>
	</div>
	<div class="mt-1 truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100" title={data.label}>
		{data.label}
	</div>
	<div class="truncate font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
		{data.nodeKey}
	</div>
</div>
<Handle type="source" position={Position.Right} class="!h-2 !w-2 !bg-zinc-400" />
