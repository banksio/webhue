<script lang="ts">
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import RelativeTime from '#lib/components/RelativeTime.svelte';
	import { KeyRound } from '@lucide/svelte';

	let apps = $derived.by(() => {
		if (!bridge.index) return [];
		return Object.values(bridge.index.nodes)
			.filter((n) => n.type === 'apps')
			.map((n) => {
				const ownedCount = (bridge.index?.outgoing[n.key] ?? []).filter((e) => e.kind === 'owner').length;
				const raw = n.raw as { 'last use date'?: string; 'create date'?: string } | undefined;
				return {
					id: n.id,
					label: n.label,
					sublabel: n.sublabel,
					missing: Boolean(n.missing),
					ownedCount,
					lastUse: raw?.['last use date'],
					created: raw?.['create date']
				};
			})
			.sort((a, b) => Number(b.missing) - Number(a.missing) || b.ownedCount - a.ownedCount);
	});
</script>

<div class="mx-auto max-w-5xl space-y-4 p-4">
	<div>
		<h1 class="flex items-center gap-2 text-base font-bold text-zinc-900 dark:text-zinc-100">
			<KeyRound class="h-4 w-4 text-zinc-500" />
			Whitelist apps &amp; orphaned owners
		</h1>
		<p class="text-xs text-zinc-500">
			Whitelist keys are API credentials and are redacted to pseudonyms (<code class="font-mono">app-1</code>, <code class="font-mono">app-2</code>…) on export.
		</p>
	</div>

	{#if !bridge.state}
		<div class="rounded border border-zinc-200 bg-white p-6 text-center text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
			<a href="#/" class="rounded bg-blue-600 px-3 py-1.5 font-semibold text-white">Connect or try demo</a>
		</div>
	{:else}
		<div class="overflow-x-auto rounded border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
			<table class="w-full text-left text-xs">
				<thead class="border-b border-zinc-200 bg-zinc-50 text-[10px] font-semibold uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60">
					<tr>
						<th class="px-3 py-2">App</th>
						<th class="px-3 py-2">Pseudonym</th>
						<th class="px-3 py-2">Status</th>
						<th class="px-3 py-2 text-right">Owned resources</th>
						<th class="px-3 py-2">Last used</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">
					{#each apps as app (app.id)}
						<tr class="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
							<td class="px-3 py-2 font-medium">
								<a href="#/apps/{encodeURIComponent(app.id)}" class="hover:underline {app.missing ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-900 dark:text-zinc-100'}">
									{app.label}
								</a>
							</td>
							<td class="px-3 py-2 font-mono text-[11px] text-zinc-500">{app.sublabel ?? '—'}</td>
							<td class="px-3 py-2">
								{#if app.missing}
									<span class="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
										Orphan (removed)
									</span>
								{:else}
									<span class="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
										Active
									</span>
								{/if}
							</td>
							<td class="px-3 py-2 text-right font-mono tabular-nums">{app.ownedCount}</td>
							<td class="px-3 py-2 text-[11px] text-zinc-600 dark:text-zinc-400">
								{#if app.lastUse}
									<RelativeTime value={app.lastUse} />
								{:else}
									—
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}
</div>
