<script lang="ts">
	import { page } from '$app/state';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import type { FindingSeverity } from '#lib/analysis/lint.ts';
	import FindingList from '#lib/components/FindingList.svelte';
	import { HeartPulse } from '@lucide/svelte';

	let severityFilter = $state<'all' | FindingSeverity>('all');
	let checkFilter = $state<string>('all');

	$effect(() => {
		const s = page.url.searchParams.get('severity');
		if (s === 'error' || s === 'warn' || s === 'info') {
			severityFilter = s;
		}
	});

	let availableChecks = $derived(
		Array.from(new Set(bridge.findings.map((f) => f.check))).sort()
	);

	let filtered = $derived(
		bridge.findings.filter((f) => {
			if (severityFilter !== 'all' && f.severity !== severityFilter) return false;
			if (checkFilter !== 'all' && f.check !== checkFilter) return false;
			return true;
		})
	);

	let counts = $derived({
		all: bridge.findings.length,
		error: bridge.findings.filter((f) => f.severity === 'error').length,
		warn: bridge.findings.filter((f) => f.severity === 'warn').length,
		info: bridge.findings.filter((f) => f.severity === 'info').length
	});
</script>

<div class="mx-auto max-w-5xl space-y-4 p-4">
	{#if !bridge.state}
		<div class="rounded border border-zinc-200 bg-white p-6 text-center text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
			<p class="mb-3 text-zinc-600 dark:text-zinc-400">Connect to a Hue bridge or load the demo to run health checks.</p>
			<div class="flex justify-center gap-2">
				<button type="button" onclick={() => bridge.loadDemo()} class="rounded bg-amber-500 px-3 py-1.5 font-semibold text-zinc-950">Try demo</button>
				<a href="#/" class="rounded border border-zinc-300 px-3 py-1.5 font-medium dark:border-zinc-700">Connect bridge</a>
			</div>
		</div>
	{:else}
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div>
				<h1 class="flex items-center gap-2 text-base font-bold text-zinc-900 dark:text-zinc-100">
					<HeartPulse class="h-4 w-4 text-red-500" />
					Health &amp; lint checks
				</h1>
				<p class="text-xs text-zinc-500">
					14 automated checks for broken references, rule feedback loops, orphaned owners, conflicts, and stale items.
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-1.5 text-xs">
				{#each (['all', 'error', 'warn', 'info'] as const) as sev}
					<button
						type="button"
						onclick={() => (severityFilter = sev)}
						class="rounded border px-2.5 py-1 text-[11px] font-semibold capitalize {severityFilter === sev
							? 'border-blue-600 bg-blue-600 text-white'
							: 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'}"
					>
						{sev} ({counts[sev]})
					</button>
				{/each}
				<select
					bind:value={checkFilter}
					aria-label="Filter by check"
					class="h-7 rounded border border-zinc-300 bg-white px-2 text-[11px] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
				>
					<option value="all">All checks</option>
					{#each availableChecks as c}
						<option value={c}>{c}</option>
					{/each}
				</select>
			</div>
		</div>

		<FindingList findings={filtered} emptyText="No findings match the selected filter." />
	{/if}
</div>
