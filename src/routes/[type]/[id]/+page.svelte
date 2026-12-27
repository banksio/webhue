<script lang="ts">
	import { page } from '$app/state';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { isResourceType } from '#lib/hue/address.ts';
	import { findingsForRef } from '#lib/analysis/lint.ts';
	import { nodeTypeColor } from '#lib/utils/format.ts';
	import RuleView from '#lib/components/RuleView.svelte';
	import ScheduleView from '#lib/components/ScheduleView.svelte';
	import SceneView from '#lib/components/SceneView.svelte';
	import SensorView from '#lib/components/SensorView.svelte';
	import GroupView from '#lib/components/GroupView.svelte';
	import LightView from '#lib/components/LightView.svelte';
	import ResourceLinkView from '#lib/components/ResourceLinkView.svelte';
	import RefList from '#lib/components/RefList.svelte';
	import FindingList from '#lib/components/FindingList.svelte';
	import GraphView from '#lib/components/GraphView.svelte';
	import JsonView from '#lib/components/JsonView.svelte';
	import type { Group, Light, ResourceLink, Rule, Scene, Schedule, Sensor } from '#lib/hue/types.ts';
	import { GitBranch } from '@lucide/svelte';

	let typeParam = $derived(page.params.type ?? '');
	let idParam = $derived(decodeURIComponent(page.params.id ?? ''));
	let validType = $derived(isResourceType(typeParam) ? typeParam : null);
	let key = $derived(validType ? `${validType}/${idParam}` : '');

	let item = $derived.by(() => {
		if (!bridge.state || !validType) return undefined;
		if (validType === 'groups' && idParam === '0') {
			return {
				name: 'All lights',
				type: 'LightGroup',
				lights: Object.keys(bridge.state.lights ?? {})
			} as Group;
		}
		return (bridge.state[validType] as Record<string, unknown>)[idParam];
	});

	let incoming = $derived(bridge.index ? (bridge.index.incoming[key] ?? []) : []);
	let outgoing = $derived(bridge.index ? (bridge.index.outgoing[key] ?? []) : []);
	let findings = $derived(findingsForRef(bridge.findings, key));
	let color = $derived(nodeTypeColor(validType ?? 'config'));
	let title = $derived(
		item && typeof item === 'object' && 'name' in item && typeof (item as { name?: string }).name === 'string'
			? (item as { name: string }).name
			: key
	);
</script>

<div class="mx-auto max-w-6xl space-y-4 p-4">
	{#if !bridge.state || !bridge.index}
		<div class="rounded border border-zinc-200 bg-white p-6 text-center text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
			<p class="mb-3 text-zinc-600 dark:text-zinc-400">
				No bridge state loaded yet for <code class="font-mono">{typeParam}/{idParam}</code>.
			</p>
			<div class="flex justify-center gap-2">
				<button type="button" onclick={() => bridge.loadDemo()} class="rounded bg-amber-500 px-3 py-1.5 font-semibold text-zinc-950">
					Try demo
				</button>
				<a href="#/" class="rounded border border-zinc-300 px-3 py-1.5 font-medium dark:border-zinc-700">
					Connect bridge
				</a>
			</div>
		</div>
	{:else if !validType || !item}
		<div class="space-y-2 rounded border border-red-500/40 bg-red-500/10 p-4 text-xs text-red-700 dark:text-red-300">
			<div class="font-semibold">Resource not found: <code class="font-mono">{key || `${typeParam}/${idParam}`}</code></div>
			<p>This resource may have been deleted from the bridge (ghost reference).</p>
			{#if incoming.length > 0 || outgoing.length > 0}
				<div class="pt-2">
					<RefList index={bridge.index} edges={incoming} direction="in" title="Referenced by" />
				</div>
			{/if}
		</div>
	{:else}
		<div class="flex flex-wrap items-start justify-between gap-2">
			<div>
				<a href="#/{validType}" class="text-[11px] capitalize text-blue-600 hover:underline dark:text-blue-400">
					← All {validType}
				</a>
				<div class="mt-0.5 flex flex-wrap items-center gap-2">
					<span class="rounded px-1.5 py-0.5 text-[10px] font-bold uppercase {color.badge}">
						{color.label}
					</span>
					<h1 class="text-base font-bold text-zinc-900 dark:text-zinc-100">{title}</h1>
					<span class="font-mono text-xs text-zinc-500">{key}</span>
				</div>
			</div>

			<a
				href="#/graph?focus={encodeURIComponent(key)}"
				class="inline-flex items-center gap-1 rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
			>
				<GitBranch class="h-3.5 w-3.5" />
				Open in graph
			</a>
		</div>

		{#if findings.length > 0}
			<FindingList {findings} compact />
		{/if}

		{#if validType === 'rules'}
			<RuleView id={idParam} rule={item as Rule} state={bridge.state} />
		{:else if validType === 'schedules'}
			<ScheduleView id={idParam} schedule={item as Schedule} state={bridge.state} />
		{:else if validType === 'scenes'}
			<SceneView id={idParam} scene={item as Scene} state={bridge.state} />
		{:else if validType === 'sensors'}
			<SensorView id={idParam} sensor={item as Sensor} state={bridge.state} />
		{:else if validType === 'groups'}
			<GroupView id={idParam} group={item as Group} state={bridge.state} />
		{:else if validType === 'lights'}
			<LightView id={idParam} light={item as Light} state={bridge.state} />
		{:else if validType === 'resourcelinks'}
			<ResourceLinkView id={idParam} resourcelink={item as ResourceLink} state={bridge.state} />
		{/if}

		<div class="grid gap-4 lg:grid-cols-2">
			<RefList index={bridge.index} edges={incoming} direction="in" title="References in" />
			<RefList index={bridge.index} edges={outgoing} direction="out" title="References out" />
		</div>

		<div class="space-y-1.5">
			<div class="flex items-center justify-between">
				<h3 class="text-xs font-semibold text-zinc-800 dark:text-zinc-200">Focus graph (2 hops)</h3>
				<a href="#/graph?focus={encodeURIComponent(key)}" class="text-[11px] text-blue-600 hover:underline dark:text-blue-400">
					Expand →
				</a>
			</div>
			<GraphView focusKey={key} hops={2} hideMembers={validType !== 'groups'} hideOwners={true} heightClass="h-[280px]" mini={true} />
		</div>

		<JsonView data={item} title="Raw JSON ({key})" />
	{/if}
</div>
