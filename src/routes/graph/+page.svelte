<script lang="ts">
	import { page } from '$app/state';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import GraphView from '#lib/components/GraphView.svelte';
	import { GitBranch, X } from '@lucide/svelte';

	let focusKey = $state<string>('');
	let hops = $state<number>(2);
	let hideMembers = $state<boolean>(true);
	let hideOwners = $state<boolean>(true);
	let hideLights = $state<boolean>(false);

	$effect(() => {
		const param = page.url.searchParams.get('focus');
		if (param !== null) focusKey = param;
	});

	let allNodeKeys = $derived.by(() => {
		if (!bridge.index) return [];
		return Object.values(bridge.index.nodes)
			.sort((a, b) => a.type.localeCompare(b.type) || a.label.localeCompare(b.label));
	});
</script>

<div class="flex h-full flex-col gap-3 p-4">
	{#if !bridge.state}
		<div class="rounded border border-zinc-200 bg-white p-6 text-center text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
			<p class="mb-3 text-zinc-600 dark:text-zinc-400">Connect to a Hue bridge or load the demo to view the dependency graph.</p>
			<div class="flex justify-center gap-2">
				<button type="button" onclick={() => bridge.loadDemo()} class="rounded bg-amber-500 px-3 py-1.5 font-semibold text-zinc-950">Try demo</button>
				<a href="#/" class="rounded border border-zinc-300 px-3 py-1.5 font-medium dark:border-zinc-700">Connect bridge</a>
			</div>
		</div>
	{:else}
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h1 class="flex items-center gap-2 text-base font-bold text-zinc-900 dark:text-zinc-100">
				<GitBranch class="h-4 w-4 text-blue-500" />
				Dependency graph
			</h1>

			<div class="flex flex-wrap items-center gap-2 text-xs">
				<div class="flex items-center gap-1">
					<select
						bind:value={focusKey}
						aria-label="Focus node"
						class="h-7 max-w-[240px] rounded border border-zinc-300 bg-white px-2 text-xs dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
					>
						<option value="">All connected nodes</option>
						{#each allNodeKeys as node}
							<option value={node.key}>[{node.type}] {node.label} ({node.id})</option>
						{/each}
					</select>
					{#if focusKey}
						<button
							type="button"
							onclick={() => (focusKey = '')}
							aria-label="Clear focus"
							class="flex h-7 w-7 items-center justify-center rounded border border-zinc-300 bg-white text-zinc-500 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900"
						>
							<X class="h-3.5 w-3.5" />
						</button>
						<select
							bind:value={hops}
							aria-label="Hop depth"
							class="h-7 rounded border border-zinc-300 bg-white px-2 text-xs dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
						>
							<option value={1}>1 hop</option>
							<option value={2}>2 hops</option>
							<option value={3}>3 hops</option>
							<option value={4}>4 hops</option>
						</select>
					{/if}
				</div>

				<label class="inline-flex cursor-pointer items-center gap-1.5 rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-900">
					<input type="checkbox" bind:checked={hideMembers} />
					Hide members
				</label>
				<label class="inline-flex cursor-pointer items-center gap-1.5 rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-900">
					<input type="checkbox" bind:checked={hideOwners} />
					Hide owners
				</label>
				<label class="inline-flex cursor-pointer items-center gap-1.5 rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-900">
					<input type="checkbox" bind:checked={hideLights} />
					Hide lights
				</label>
			</div>
		</div>

		<div class="flex flex-wrap items-center gap-3 text-[10px] text-zinc-500">
			<span class="flex items-center gap-1"><span class="h-0.5 w-3 bg-amber-500"></span> condition</span>
			<span class="flex items-center gap-1"><span class="h-0.5 w-3 bg-blue-500"></span> action</span>
			<span class="flex items-center gap-1"><span class="h-0.5 w-3 bg-violet-500"></span> schedule</span>
			<span class="flex items-center gap-1"><span class="h-0.5 w-3 bg-teal-500"></span> scene</span>
			<span class="flex items-center gap-1"><span class="h-0.5 w-3 bg-indigo-500"></span> link</span>
			<span class="flex items-center gap-1"><span class="h-0.5 w-3 bg-pink-500"></span> v2 automation</span>
			<span class="ml-auto">Click any node to open its detail view.</span>
		</div>

		<div class="min-h-[420px] flex-1">
			<GraphView
				focusKey={focusKey || undefined}
				{hops}
				{hideMembers}
				{hideOwners}
				{hideLights}
				heightClass="h-full min-h-[480px]"
			/>
		</div>
	{/if}
</div>
