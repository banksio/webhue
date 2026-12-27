<script lang="ts">
	import { page } from '$app/state';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { isResourceType } from '#lib/hue/address.ts';
	import ResourceTable from '#lib/components/ResourceTable.svelte';

	let typeParam = $derived(page.params.type ?? '');
	let validType = $derived(isResourceType(typeParam) ? typeParam : null);
</script>

<div class="mx-auto max-w-6xl space-y-3 p-4">
	{#if !bridge.state}
		<div class="rounded border border-zinc-200 bg-white p-6 text-center text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
			<p class="mb-3 text-zinc-600 dark:text-zinc-400">Connect to a Hue bridge or load the demo to browse resources.</p>
			<div class="flex justify-center gap-2">
				<button type="button" onclick={() => bridge.loadDemo()} class="rounded bg-amber-500 px-3 py-1.5 font-semibold text-zinc-950">Try demo</button>
				<a href="#/" class="rounded border border-zinc-300 px-3 py-1.5 font-medium dark:border-zinc-700">Connect bridge</a>
			</div>
		</div>
	{:else if !validType}
		<div class="rounded border border-red-500/40 bg-red-500/10 p-4 text-xs text-red-700 dark:text-red-300">
			Unknown resource type: <code class="font-mono">{typeParam}</code>
		</div>
	{:else}
		<h1 class="text-base font-bold capitalize text-zinc-900 dark:text-zinc-100">{validType}</h1>
		<ResourceTable type={validType} />
	{/if}
</div>
