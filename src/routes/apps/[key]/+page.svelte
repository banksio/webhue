<script lang="ts">
	import { page } from '$app/state';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { findingsForRef } from '#lib/analysis/lint.ts';
	import RefList from '#lib/components/RefList.svelte';
	import FindingList from '#lib/components/FindingList.svelte';
	import RelativeTime from '#lib/components/RelativeTime.svelte';
	import { KeyRound } from '@lucide/svelte';

	let appId = $derived(decodeURIComponent(page.params.key ?? ''));
	let nodeKey = $derived(`apps/${appId}`);
	let node = $derived(bridge.index?.nodes[nodeKey]);
	let ownedEdges = $derived((bridge.index?.outgoing[nodeKey] ?? []).filter((e) => e.kind === 'owner'));
	let findings = $derived(findingsForRef(bridge.findings, nodeKey));
	let meta = $derived(node?.raw as { 'last use date'?: string; 'create date'?: string } | undefined);
</script>

<div class="mx-auto max-w-5xl space-y-4 p-4">
	{#if !bridge.state || !bridge.index}
		<div class="rounded border border-zinc-200 bg-white p-6 text-center text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
			<a href="#/" class="rounded bg-blue-600 px-3 py-1.5 font-semibold text-white">Connect or try demo</a>
		</div>
	{:else if !node}
		<div class="rounded border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60">
			App not found.
		</div>
	{:else}
		<div class="space-y-1">
			<a href="#/apps" class="text-[11px] text-blue-600 hover:underline dark:text-blue-400">← All apps</a>
			<div class="flex flex-wrap items-center gap-2">
				<KeyRound class="h-4 w-4 text-zinc-500" />
				<h1 class="text-base font-bold text-zinc-900 dark:text-zinc-100">{node.label}</h1>
				{#if node.missing}
					<span class="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
						Not in whitelist (orphan owner)
					</span>
				{/if}
			</div>
			{#if meta}
				<p class="text-[11px] text-zinc-500">
					Created: <RelativeTime value={meta['create date']} /> · Last used: <RelativeTime value={meta['last use date']} />
				</p>
			{/if}
		</div>

		{#if findings.length > 0}
			<FindingList {findings} compact />
		{/if}

		<RefList index={bridge.index} edges={ownedEdges} direction="out" title="Resources owned by this app" />
	{/if}
</div>
