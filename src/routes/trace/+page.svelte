<script lang="ts">
	import { page } from '$app/state';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { traceLight } from '#lib/analysis/trace.ts';
	import TracePath from '#lib/components/TracePath.svelte';
	import { Activity } from '@lucide/svelte';

	let selectedLightId = $state<string>('');

	let lights = $derived.by(() => {
		if (!bridge.state?.lights) return [];
		return Object.entries(bridge.state.lights)
			.map(([id, light]) => ({ id, light }))
			.sort((a, b) => a.light.name.localeCompare(b.light.name, undefined, { numeric: true }));
	});

	$effect(() => {
		const param = page.url.searchParams.get('light');
		if (param && bridge.state?.lights[param]) {
			selectedLightId = param;
		} else if (!selectedLightId && lights.length > 0) {
			// Default to Bedroom Ceiling (9) in demo if present, otherwise first light
			const preferred = lights.find((l) => l.id === '9') ?? lights[0];
			selectedLightId = preferred.id;
		}
	});

	let causes = $derived(
		bridge.index && selectedLightId ? traceLight(bridge.index, selectedLightId) : []
	);
	let selectedLight = $derived(selectedLightId ? bridge.state?.lights[selectedLightId] : undefined);
</script>

<div class="mx-auto max-w-5xl space-y-4 p-4">
	{#if !bridge.state}
		<div class="rounded border border-zinc-200 bg-white p-6 text-center text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
			<p class="mb-3 text-zinc-600 dark:text-zinc-400">Connect to a Hue bridge or load the demo to trace lights.</p>
			<div class="flex justify-center gap-2">
				<button type="button" onclick={() => bridge.loadDemo()} class="rounded bg-amber-500 px-3 py-1.5 font-semibold text-zinc-950">Try demo</button>
				<a href="#/" class="rounded border border-zinc-300 px-3 py-1.5 font-medium dark:border-zinc-700">Connect bridge</a>
			</div>
		</div>
	{:else}
		<div class="flex flex-wrap items-end justify-between gap-3">
			<div>
				<h1 class="flex items-center gap-2 text-base font-bold text-zinc-900 dark:text-zinc-100">
					<Activity class="h-4 w-4 text-blue-500" />
					Why did this light change?
				</h1>
				<p class="text-xs text-zinc-500">
					Reverse-traces rules, schedules, groups, scenes, CLIP sensor chains, and best-effort v2 automations. Sorted by most-recent trigger.
				</p>
			</div>

			<div class="flex items-center gap-2">
				<label for="trace-light-select" class="text-xs font-medium text-zinc-600 dark:text-zinc-400">Light:</label>
				<select
					id="trace-light-select"
					bind:value={selectedLightId}
					class="h-8 rounded border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
				>
					{#each lights as l}
						<option value={l.id}>{l.light.name} (#{l.id})</option>
					{/each}
				</select>
			</div>
		</div>

		{#if selectedLight}
			<div class="flex items-center justify-between rounded border border-zinc-200 bg-zinc-100/70 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900/50">
				<div class="flex items-center gap-2">
					<span class="h-2 w-2 rounded-full {selectedLight.state?.on ? 'bg-amber-400' : 'bg-zinc-400/50'}"></span>
					<a href="#/lights/{encodeURIComponent(selectedLightId)}" class="font-semibold hover:underline">{selectedLight.name}</a>
					<span class="font-mono text-[10px] text-zinc-500">lights/{selectedLightId}</span>
				</div>
				<span class="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
					{causes.length} possible cause{causes.length === 1 ? '' : 's'}
				</span>
			</div>
		{/if}

		{#if causes.length === 0}
			<div class="rounded border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60">
				No v1 rules, schedules, or v2 automations found targeting this light.
			</div>
		{:else}
			<div class="space-y-2.5">
				{#each causes as cause (cause.id)}
					<TracePath {cause} />
				{/each}
			</div>
		{/if}
	{/if}
</div>
