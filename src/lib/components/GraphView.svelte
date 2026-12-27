<script lang="ts">
	import { SvelteFlow, Background, Controls, MiniMap, type NodeTypes } from '@xyflow/svelte';
	import '@xyflow/svelte/dist/style.css';
	import { goto } from '$app/navigation';
	import { buildGraph, type HueFlowEdge, type HueFlowNode } from '#lib/analysis/graph.ts';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { settings } from '#lib/stores/settings.svelte.ts';
	import { nodeHref } from '#lib/utils/format.ts';
	import GraphNode from './GraphNode.svelte';

	interface Props {
		focusKey?: string;
		hops?: number;
		hideMembers?: boolean;
		hideOwners?: boolean;
		hideLights?: boolean;
		heightClass?: string;
		mini?: boolean;
	}
	let {
		focusKey,
		hops = 2,
		hideMembers = true,
		hideOwners = true,
		hideLights = false,
		heightClass = 'h-[640px]',
		mini = false
	}: Props = $props();

	const nodeTypes: NodeTypes = { hueNode: GraphNode };

	let nodes = $state.raw<HueFlowNode[]>([]);
	let edges = $state.raw<HueFlowEdge[]>([]);
	let truncated = $state(false);

	$effect(() => {
		if (!bridge.index) {
			nodes = [];
			edges = [];
			truncated = false;
			return;
		}
		const built = buildGraph(bridge.index, {
			focusKey,
			hops,
			hideMembers,
			hideOwners,
			hideLights,
			findingCounts: bridge.findingCountsByRef
		});
		nodes = built.nodes;
		edges = built.edges;
		truncated = built.truncated;
	});

	function handleNodeClick({ node }: { node: HueFlowNode }) {
		const target = nodeHref(node.data.nodeKey);
		if (target.startsWith('#/')) {
			window.location.hash = target;
		} else {
			void goto(target);
		}
	}
</script>

<div class="relative w-full overflow-hidden rounded border border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950 {heightClass}">
	{#if nodes.length === 0}
		<div class="flex h-full items-center justify-center text-xs text-zinc-500">
			No connected nodes match the current graph filters.
		</div>
	{:else}
		<SvelteFlow
			bind:nodes
			bind:edges
			{nodeTypes}
			forceColorMode={settings.resolvedDark ? 'dark' : 'light'}
			fitView
			minZoom={0.15}
			maxZoom={2}
			nodesDraggable={true}
			nodesConnectable={false}
			onnodeclick={handleNodeClick}
			proOptions={{ hideAttribution: true }}
		>
			<Background />
			<Controls showLock={false} />
			{#if !mini}
				<MiniMap />
			{/if}
		</SvelteFlow>
	{/if}

	{#if truncated}
		<div class="pointer-events-none absolute left-2 top-2 rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-800 dark:text-amber-200">
			Graph capped at 200 nodes — pick a focus node to inspect closer.
		</div>
	{/if}
</div>
