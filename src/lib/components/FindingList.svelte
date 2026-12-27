<script lang="ts">
	import type { Finding } from '#lib/analysis/lint.ts';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { settings } from '#lib/stores/settings.svelte.ts';
	import { nodeHref } from '#lib/utils/format.ts';
	import FindingBadge from './FindingBadge.svelte';
	import { GitBranch, Wrench } from '@lucide/svelte';

	interface Props {
		findings: Finding[];
		emptyText?: string;
		compact?: boolean;
	}
	let { findings, emptyText = 'No findings detected.', compact = false }: Props = $props();

	async function runQuickFix(f: Finding) {
		if (!f.quickFix) return;
		await bridge.requestWrite({
			method: f.quickFix.method,
			path: f.quickFix.path,
			body: f.quickFix.body,
			title: f.quickFix.label,
			description: `Quick fix for: ${f.title}`
		});
	}
</script>

{#if findings.length === 0}
	<div class="rounded border border-zinc-200 bg-white px-3 py-4 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/50">
		{emptyText}
	</div>
{:else}
	<div class="divide-y divide-zinc-200 rounded border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/60">
		{#each findings as f (f.id)}
			<div class="flex flex-col gap-1.5 {compact ? 'px-3 py-2' : 'px-3.5 py-2.5'} text-xs sm:flex-row sm:items-start sm:justify-between">
				<div class="min-w-0 space-y-1">
					<div class="flex flex-wrap items-center gap-2">
						<FindingBadge severity={f.severity} />
						<span class="font-semibold text-zinc-900 dark:text-zinc-100">{f.title}</span>
						<span class="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
							{f.check}
						</span>
					</div>
					<p class="text-zinc-600 dark:text-zinc-400">{f.detail}</p>
					{#if f.refs.length > 0}
						<div class="flex flex-wrap items-center gap-1.5 pt-0.5">
							{#each f.refs as ref}
								{@const node = bridge.index?.nodes[ref]}
								<a
									href={nodeHref(ref)}
									class="inline-flex items-center rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-700 hover:border-blue-400 hover:text-blue-700 dark:border-zinc-700 dark:bg-zinc-800/70 dark:text-zinc-300 dark:hover:text-blue-300"
								>
									{node?.label ?? ref}
									<span class="ml-1 text-zinc-400">({ref})</span>
								</a>
							{/each}
						</div>
					{/if}
				</div>

				<div class="flex shrink-0 items-center gap-1.5 sm:pt-0.5">
					{#if f.refs[0] && !f.refs[0].startsWith('apps/')}
						<a
							href="#/graph?focus={encodeURIComponent(f.refs[0])}"
							class="inline-flex items-center gap-1 rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
						>
							<GitBranch class="h-3 w-3" />
							Graph
						</a>
					{/if}
					{#if f.quickFix && settings.writesEnabled}
						<button
							type="button"
							onclick={() => runQuickFix(f)}
							class="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-semibold text-white {f.quickFix.method === 'DELETE'
								? 'border-red-600 bg-red-600 hover:bg-red-700'
								: 'border-amber-600 bg-amber-600 hover:bg-amber-700'}"
						>
							<Wrench class="h-3 w-3" />
							{f.quickFix.label}
						</button>
					{/if}
				</div>
			</div>
		{/each}
	</div>
{/if}
