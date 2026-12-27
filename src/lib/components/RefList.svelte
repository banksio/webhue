<script lang="ts">
	import type { BridgeIndex, IndexEdge } from '#lib/analysis/index.ts';
	import { nodeHref, nodeTypeColor } from '#lib/utils/format.ts';

	interface Props {
		index: BridgeIndex;
		edges: IndexEdge[];
		direction: 'in' | 'out';
		title: string;
	}
	let { index, edges, direction, title }: Props = $props();
</script>

<div class="rounded border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
	<div class="flex items-center justify-between border-b border-zinc-200 px-3 py-1.5 dark:border-zinc-800">
		<h3 class="text-xs font-semibold text-zinc-800 dark:text-zinc-200">{title}</h3>
		<span class="font-mono text-[10px] text-zinc-500">{edges.length}</span>
	</div>
	{#if edges.length === 0}
		<div class="px-3 py-3 text-xs text-zinc-500">None</div>
	{:else}
		<ul class="divide-y divide-zinc-100 text-xs dark:divide-zinc-800/80">
			{#each edges as edge}
				{@const targetKey = direction === 'out' ? edge.to : edge.from}
				{@const node = index.nodes[targetKey]}
				{@const color = nodeTypeColor(node?.type ?? 'config')}
				<li class="flex items-center justify-between gap-2 px-3 py-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
					<div class="flex min-w-0 items-center gap-2">
						<span class="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase {color.badge}">
							{color.label}
						</span>
						<a
							href={nodeHref(targetKey)}
							class="truncate font-medium hover:underline {node?.missing ? 'text-red-600 dark:text-red-400' : 'text-zinc-800 dark:text-zinc-100'}"
						>
							{node?.label ?? targetKey}
						</a>
						{#if node?.missing}
							<span class="rounded bg-red-500/15 px-1 text-[10px] font-medium text-red-700 dark:text-red-300">
								missing
							</span>
						{/if}
					</div>
					<span class="shrink-0 font-mono text-[10px] text-zinc-500">
						{edge.kind}{edge.label ? ` · ${edge.label}` : ''}
					</span>
				</li>
			{/each}
		</ul>
	{/if}
</div>
