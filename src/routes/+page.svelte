<script lang="ts">
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import ConnectWizard from '#lib/components/ConnectWizard.svelte';
	import V2Notice from '#lib/components/V2Notice.svelte';
	import FindingBadge from '#lib/components/FindingBadge.svelte';
	import RelativeTime from '#lib/components/RelativeTime.svelte';
	import { Activity, GitBranch, HeartPulse, Sparkles } from '@lucide/svelte';

	let errorFindings = $derived(bridge.findings.filter((f) => f.severity === 'error'));
	let warnFindings = $derived(bridge.findings.filter((f) => f.severity === 'warn'));
	let infoFindings = $derived(bridge.findings.filter((f) => f.severity === 'info'));

	let capabilityBars = $derived.by(() => {
		const idx = bridge.index;
		if (!idx) return [];
		const caps = bridge.capabilities;
		return [
			{ label: 'Lights', used: idx.counts.lights, total: caps?.lights?.total ?? 63, href: '#/lights' },
			{ label: 'Groups', used: idx.counts.groups, total: caps?.groups?.total ?? 64, href: '#/groups' },
			{ label: 'Scenes', used: idx.counts.scenes, total: caps?.scenes?.total ?? 200, href: '#/scenes' },
			{ label: 'Schedules', used: idx.counts.schedules, total: caps?.schedules?.total ?? 100, href: '#/schedules' },
			{ label: 'Rules', used: idx.counts.rules, total: caps?.rules?.total ?? 250, href: '#/rules' },
			{ label: 'Sensors', used: idx.counts.sensors, total: caps?.sensors?.total ?? 64, href: '#/sensors' },
			{ label: 'Resourcelinks', used: idx.counts.resourcelinks, total: caps?.resourcelinks?.total ?? 64, href: '#/resourcelinks' }
		];
	});

	let recentRules = $derived.by(() => {
		if (!bridge.state?.rules) return [];
		return Object.entries(bridge.state.rules)
			.map(([id, rule]) => ({ id, rule }))
			.filter((r) => r.rule.lasttriggered && r.rule.lasttriggered !== 'none')
			.sort((a, b) => (b.rule.lasttriggered ?? '').localeCompare(a.rule.lasttriggered ?? ''))
			.slice(0, 8);
	});
</script>

{#if !bridge.state}
	<ConnectWizard />
{:else}
	<div class="mx-auto max-w-6xl space-y-4 p-4">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div>
				<h1 class="text-base font-bold text-zinc-900 dark:text-zinc-100">
					{bridge.state.config?.name ?? 'Hue Bridge'}
				</h1>
				<p class="font-mono text-[11px] text-zinc-500">
					{bridge.state.config?.modelid ?? 'BSB002'} · API {bridge.state.config?.apiversion ?? 'v1'} · SW {bridge.state.config?.swversion ?? '—'} · TZ {bridge.state.config?.timezone ?? '—'}
				</p>
			</div>

			<div class="flex flex-wrap items-center gap-1.5">
				<a
					href="#/trace"
					class="inline-flex items-center gap-1.5 rounded bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
				>
					<Activity class="h-3.5 w-3.5" />
					Trace a light
				</a>
				<a
					href="#/graph"
					class="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
				>
					<GitBranch class="h-3.5 w-3.5" />
					Dependency graph
				</a>
				<a
					href="#/health"
					class="inline-flex items-center gap-1.5 rounded border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
				>
					<HeartPulse class="h-3.5 w-3.5" />
					Health ({bridge.findings.length})
				</a>
			</div>
		</div>

		<V2Notice />

		<!-- Findings summary cards -->
		<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
			<a href="#/health?severity=error" class="rounded border border-red-500/30 bg-white p-3 hover:border-red-500 dark:bg-zinc-900/60">
				<div class="flex items-center justify-between">
					<span class="text-[11px] font-medium text-zinc-500">Errors</span>
					<FindingBadge severity="error" count={errorFindings.length} compact />
				</div>
				<div class="mt-1 font-mono text-2xl font-bold text-red-600 tabular-nums dark:text-red-400">
					{errorFindings.length}
				</div>
				<div class="mt-0.5 text-[10px] text-zinc-500">Broken refs, loops, deleted resources</div>
			</a>

			<a href="#/health?severity=warn" class="rounded border border-amber-500/30 bg-white p-3 hover:border-amber-500 dark:bg-zinc-900/60">
				<div class="flex items-center justify-between">
					<span class="text-[11px] font-medium text-zinc-500">Warnings</span>
					<FindingBadge severity="warn" count={warnFindings.length} compact />
				</div>
				<div class="mt-1 font-mono text-2xl font-bold text-amber-600 tabular-nums dark:text-amber-400">
					{warnFindings.length}
				</div>
				<div class="mt-0.5 text-[10px] text-zinc-500">Orphans, conflicts, group 0, expired</div>
			</a>

			<a href="#/health?severity=info" class="rounded border border-sky-500/30 bg-white p-3 hover:border-sky-500 dark:bg-zinc-900/60">
				<div class="flex items-center justify-between">
					<span class="text-[11px] font-medium text-zinc-500">Info</span>
					<FindingBadge severity="info" count={infoFindings.length} compact />
				</div>
				<div class="mt-1 font-mono text-2xl font-bold text-sky-600 tabular-nums dark:text-sky-400">
					{infoFindings.length}
				</div>
				<div class="mt-0.5 text-[10px] text-zinc-500">Unused items, hot rules, battery</div>
			</a>

			<a href="#/automations" class="rounded border border-pink-500/30 bg-white p-3 hover:border-pink-500 dark:bg-zinc-900/60">
				<div class="flex items-center justify-between">
					<span class="text-[11px] font-medium text-zinc-500">v2 Automations</span>
					<Sparkles class="h-3.5 w-3.5 text-pink-500" />
				</div>
				<div class="mt-1 font-mono text-2xl font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
					{bridge.behaviors?.available ? bridge.behaviors.instances.length : '—'}
				</div>
				<div class="mt-0.5 text-[10px] text-zinc-500">
					{bridge.behaviors?.available ? 'Loaded via CLIP v2 (read-only)' : 'Best-effort unavailable'}
				</div>
			</a>
		</div>

		<div class="grid gap-4 lg:grid-cols-2">
			<!-- Capabilities usage -->
			<div class="rounded border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
				<div class="mb-2.5 flex items-center justify-between">
					<h2 class="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Bridge capacity</h2>
					<span class="font-mono text-[10px] text-zinc-500">
						{bridge.capabilities ? 'from /capabilities' : 'estimated defaults'}
					</span>
				</div>
				<div class="space-y-2 text-xs">
					{#each capabilityBars as bar}
						{@const pct = Math.min(100, Math.round((bar.used / Math.max(1, bar.total)) * 100))}
						<a href={bar.href} class="block group">
							<div class="mb-0.5 flex items-center justify-between text-[11px]">
								<span class="font-medium text-zinc-700 group-hover:text-blue-600 dark:text-zinc-300 dark:group-hover:text-blue-400">
									{bar.label}
								</span>
								<span class="font-mono tabular-nums text-zinc-500">
									{bar.used} / {bar.total} ({pct}%)
								</span>
							</div>
							<div class="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
								<div
									class="h-full rounded-full transition-all {pct >= 80 ? 'bg-amber-500' : 'bg-blue-500'}"
									style="width: {pct}%"
								></div>
							</div>
						</a>
					{/each}
				</div>
			</div>

			<!-- Recently triggered rules -->
			<div class="rounded border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
				<div class="flex items-center justify-between border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
					<h2 class="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Recently triggered rules</h2>
					<a href="#/rules" class="text-[11px] text-blue-600 hover:underline dark:text-blue-400">All rules →</a>
				</div>
				{#if recentRules.length === 0}
					<div class="px-3 py-6 text-center text-xs text-zinc-500">No rule triggers recorded.</div>
				{:else}
					<ul class="divide-y divide-zinc-100 text-xs dark:divide-zinc-800/80">
						{#each recentRules as item}
							{@const fc = bridge.findingCountsByRef[`rules/${item.id}`]}
							<li class="flex items-center justify-between gap-2 px-3 py-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
								<div class="flex min-w-0 items-center gap-2">
									<a href="#/rules/{encodeURIComponent(item.id)}" class="truncate font-medium text-zinc-900 hover:text-blue-600 hover:underline dark:text-zinc-100 dark:hover:text-blue-400">
										{item.rule.name}
									</a>
									{#if fc?.error}<FindingBadge severity="error" count={fc.error} compact />{/if}
									{#if fc?.warn}<FindingBadge severity="warn" count={fc.warn} compact />{/if}
								</div>
								<div class="flex shrink-0 items-center gap-3 text-[11px] text-zinc-500">
									<span class="font-mono tabular-nums">{item.rule.timestriggered ?? 0}×</span>
									<RelativeTime value={item.rule.lasttriggered} />
								</div>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>

		<!-- Top findings preview -->
		{#if errorFindings.length > 0 || warnFindings.length > 0}
			<div class="rounded border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
				<div class="flex items-center justify-between border-b border-zinc-200 px-3 py-2 dark:border-zinc-800">
					<h2 class="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Top suspects</h2>
					<a href="#/health" class="text-[11px] text-blue-600 hover:underline dark:text-blue-400">View all findings →</a>
				</div>
				<ul class="divide-y divide-zinc-100 text-xs dark:divide-zinc-800/80">
					{#each [...errorFindings, ...warnFindings].slice(0, 6) as f (f.id)}
						<li class="flex items-center justify-between gap-2 px-3 py-2">
							<div class="flex min-w-0 items-center gap-2">
								<FindingBadge severity={f.severity} />
								<span class="truncate font-medium text-zinc-900 dark:text-zinc-100">{f.title}</span>
							</div>
							<span class="shrink-0 font-mono text-[10px] text-zinc-500">{f.check}</span>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</div>
{/if}
