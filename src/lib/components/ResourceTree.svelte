<script lang="ts">
	import { page } from '$app/state';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import type { ResourceType } from '#lib/hue/types.ts';
	import { nodeHref } from '#lib/utils/format.ts';
	import FindingBadge from './FindingBadge.svelte';
	import {
		Activity,
		ChevronDown,
		ChevronRight,
		Clock,
		GitBranch,
		HeartPulse,
		KeyRound,
		Layers,
		LayoutDashboard,
		Lightbulb,
		Link2,
		Palette,
		Radio,
		Search,
		Sparkles,
		Terminal,
		Workflow
	} from '@lucide/svelte';

	let search = $state('');
	let expanded = $state<Record<string, boolean>>({
		rules: false,
		schedules: false,
		lights: false,
		groups: false,
		scenes: false,
		sensors: false,
		resourcelinks: false,
		apps: false
	});

	let currentHash = $derived(page.url.hash || '#/');

	const SECTIONS: Array<{ type: ResourceType; label: string; icon: typeof Lightbulb }> = [
		{ type: 'lights', label: 'Lights', icon: Lightbulb },
		{ type: 'groups', label: 'Groups', icon: Layers },
		{ type: 'scenes', label: 'Scenes', icon: Palette },
		{ type: 'schedules', label: 'Schedules', icon: Clock },
		{ type: 'rules', label: 'Rules', icon: Workflow },
		{ type: 'sensors', label: 'Sensors', icon: Radio },
		{ type: 'resourcelinks', label: 'Resourcelinks', icon: Link2 }
	];

	function toggle(key: string) {
		expanded[key] = !expanded[key];
	}

	let errorCount = $derived(bridge.findings.filter((f) => f.severity === 'error').length);
	let warnCount = $derived(bridge.findings.filter((f) => f.severity === 'warn').length);

	function sectionFindings(type: string): { error: number; warn: number } {
		let error = 0;
		let warn = 0;
		const prefix = `${type}/`;
		for (const [ref, fc] of Object.entries(bridge.findingCountsByRef)) {
			if (ref.startsWith(prefix)) {
				error += fc.error;
				warn += fc.warn;
			}
		}
		return { error, warn };
	}

	function itemsFor(type: ResourceType): Array<{ id: string; name: string; status?: string; key: string }> {
		const bucket = bridge.state?.[type] as Record<string, { name?: string; status?: string }> | undefined;
		if (!bucket) return [];
		const q = search.trim().toLowerCase();
		return Object.entries(bucket)
			.map(([id, item]) => ({
				id,
				name: item?.name || `${type.slice(0, -1)} ${id}`,
				status: item?.status,
				key: `${type}/${id}`
			}))
			.filter((item) => !q || item.name.toLowerCase().includes(q) || item.id.toLowerCase().includes(q))
			.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
	}

	let appItems = $derived.by(() => {
		if (!bridge.index) return [];
		const q = search.trim().toLowerCase();
		return Object.values(bridge.index.nodes)
			.filter((n) => n.type === 'apps')
			.filter((n) => !q || n.label.toLowerCase().includes(q) || (n.sublabel ?? '').toLowerCase().includes(q))
			.sort((a, b) => Number(Boolean(b.missing)) - Number(Boolean(a.missing)) || a.label.localeCompare(b.label));
	});

	let v2Count = $derived(bridge.behaviors?.available ? bridge.behaviors.instances.length : 0);

	let isFiltering = $derived(search.trim().length > 0);
</script>

<aside class="flex h-full w-64 shrink-0 flex-col border-r border-zinc-200 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-900/50">
	<div class="border-b border-zinc-200 p-2 dark:border-zinc-800">
		<div class="relative">
			<Search class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
			<input
				type="search"
				bind:value={search}
				placeholder="Filter resources…"
				class="h-7 w-full rounded border border-zinc-300 bg-white pl-7 pr-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
			/>
		</div>
	</div>

	<nav class="flex-1 overflow-y-auto py-1.5 text-xs">
		<!-- Tools / Analysis -->
		<div class="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
			Analysis
		</div>
		<a
			href="#/"
			class="flex items-center gap-2 px-2.5 py-1.5 {currentHash === '#/' || currentHash === ''
				? 'bg-blue-500/15 font-medium text-blue-700 dark:text-blue-300'
				: 'text-zinc-700 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800/70'}"
		>
			<LayoutDashboard class="h-3.5 w-3.5 shrink-0" />
			<span>Dashboard</span>
		</a>
		<a
			href="#/trace"
			class="flex items-center gap-2 px-2.5 py-1.5 {currentHash.startsWith('#/trace')
				? 'bg-blue-500/15 font-medium text-blue-700 dark:text-blue-300'
				: 'text-zinc-700 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800/70'}"
		>
			<Activity class="h-3.5 w-3.5 shrink-0" />
			<span>Trace light</span>
		</a>
		<a
			href="#/graph"
			class="flex items-center gap-2 px-2.5 py-1.5 {currentHash.startsWith('#/graph')
				? 'bg-blue-500/15 font-medium text-blue-700 dark:text-blue-300'
				: 'text-zinc-700 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800/70'}"
		>
			<GitBranch class="h-3.5 w-3.5 shrink-0" />
			<span>Dependency graph</span>
		</a>
		<a
			href="#/health"
			class="flex items-center justify-between px-2.5 py-1.5 {currentHash.startsWith('#/health')
				? 'bg-blue-500/15 font-medium text-blue-700 dark:text-blue-300'
				: 'text-zinc-700 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800/70'}"
		>
			<span class="flex items-center gap-2">
				<HeartPulse class="h-3.5 w-3.5 shrink-0" />
				<span>Health checks</span>
			</span>
			<span class="flex items-center gap-1">
				{#if errorCount > 0}
					<FindingBadge severity="error" count={errorCount} compact />
				{/if}
				{#if warnCount > 0}
					<FindingBadge severity="warn" count={warnCount} compact />
				{/if}
			</span>
		</a>
		<a
			href="#/console"
			class="flex items-center gap-2 px-2.5 py-1.5 {currentHash.startsWith('#/console')
				? 'bg-blue-500/15 font-medium text-blue-700 dark:text-blue-300'
				: 'text-zinc-700 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800/70'}"
		>
			<Terminal class="h-3.5 w-3.5 shrink-0" />
			<span>Raw console</span>
		</a>

		<div class="mx-2 my-2 border-t border-zinc-200 dark:border-zinc-800"></div>

		<!-- Resource Tree -->
		<div class="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
			Resources
		</div>

		{#each SECTIONS as section}
			{@const items = itemsFor(section.type)}
			{@const total = Object.keys(bridge.state?.[section.type] ?? {}).length}
			{@const isOpen = isFiltering ? items.length > 0 : expanded[section.type]}
			{@const badges = sectionFindings(section.type)}
			{@const Icon = section.icon}
			<div>
				<div class="flex items-center hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70">
					<button
						type="button"
						onclick={() => toggle(section.type)}
						aria-label="Toggle {section.label}"
						class="flex h-7 w-6 shrink-0 items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
					>
						{#if isOpen}
							<ChevronDown class="h-3 w-3" />
						{:else}
							<ChevronRight class="h-3 w-3" />
						{/if}
					</button>
					<a
						href="#/{section.type}"
						class="flex h-7 flex-1 items-center justify-between pr-2 {currentHash === `#/${section.type}`
							? 'font-semibold text-blue-700 dark:text-blue-300'
							: 'text-zinc-700 dark:text-zinc-200'}"
					>
						<span class="flex items-center gap-1.5">
							<Icon class="h-3.5 w-3.5 shrink-0 text-zinc-500" />
							<span>{section.label}</span>
						</span>
						<span class="flex items-center gap-1">
							{#if badges.error > 0}
								<span class="h-1.5 w-1.5 rounded-full bg-red-500" title="{badges.error} errors"></span>
							{:else if badges.warn > 0}
								<span class="h-1.5 w-1.5 rounded-full bg-amber-500" title="{badges.warn} warnings"></span>
							{/if}
							<span class="font-mono text-[10px] text-zinc-500 tabular-nums">{isFiltering ? items.length : total}</span>
						</span>
					</a>
				</div>
				{#if isOpen}
					<div class="ml-3 border-l border-zinc-200 dark:border-zinc-800">
						{#each items as item}
							{@const fc = bridge.findingCountsByRef[item.key]}
							{@const active = currentHash === nodeHref(item.key)}
							<a
								href={nodeHref(item.key)}
								class="flex items-center justify-between gap-1 py-1 pl-2.5 pr-2 text-[11px] {active
									? 'bg-blue-500/15 font-medium text-blue-700 dark:text-blue-300'
									: 'text-zinc-600 hover:bg-zinc-200/50 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'}"
							>
								<span class="truncate {item.status === 'disabled' ? 'line-through opacity-60' : ''}">
									{item.name}
								</span>
								<span class="flex shrink-0 items-center gap-1">
									{#if fc?.error}
										<span class="h-1.5 w-1.5 rounded-full bg-red-500"></span>
									{:else if fc?.warn}
										<span class="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
									{/if}
									<span class="font-mono text-[10px] text-zinc-400">{item.id.length > 5 ? item.id.slice(0, 5) : item.id}</span>
								</span>
							</a>
						{/each}
					</div>
				{/if}
			</div>
		{/each}

		<!-- Apps -->
		<div>
			<div class="flex items-center hover:bg-zinc-200/60 dark:hover:bg-zinc-800/70">
				<button
					type="button"
					onclick={() => toggle('apps')}
					aria-label="Toggle Apps"
					class="flex h-7 w-6 shrink-0 items-center justify-center text-zinc-500"
				>
					{#if isFiltering ? appItems.length > 0 : expanded.apps}
						<ChevronDown class="h-3 w-3" />
					{:else}
						<ChevronRight class="h-3 w-3" />
					{/if}
				</button>
				<a
					href="#/apps"
					class="flex h-7 flex-1 items-center justify-between pr-2 {currentHash === '#/apps'
						? 'font-semibold text-blue-700 dark:text-blue-300'
						: 'text-zinc-700 dark:text-zinc-200'}"
				>
					<span class="flex items-center gap-1.5">
						<KeyRound class="h-3.5 w-3.5 shrink-0 text-zinc-500" />
						<span>Apps</span>
					</span>
					<span class="font-mono text-[10px] text-zinc-500 tabular-nums">{appItems.length}</span>
				</a>
			</div>
			{#if isFiltering ? appItems.length > 0 : expanded.apps}
				<div class="ml-3 border-l border-zinc-200 dark:border-zinc-800">
					{#each appItems as app}
						<a
							href="#/apps/{encodeURIComponent(app.id)}"
							class="flex items-center justify-between gap-1 py-1 pl-2.5 pr-2 text-[11px] {currentHash === `#/apps/${encodeURIComponent(app.id)}`
								? 'bg-blue-500/15 font-medium text-blue-700 dark:text-blue-300'
								: 'text-zinc-600 hover:bg-zinc-200/50 dark:text-zinc-400 dark:hover:bg-zinc-800/60'}"
						>
							<span class="truncate {app.missing ? 'text-amber-600 dark:text-amber-400' : ''}">
								{app.label}
							</span>
							{#if app.missing}
								<span class="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" title="Orphaned owner"></span>
							{/if}
						</a>
					{/each}
				</div>
			{/if}
		</div>

		<!-- v2 Hue App Automations -->
		<a
			href="#/automations"
			class="flex items-center justify-between px-2.5 py-1.5 {currentHash.startsWith('#/automations')
				? 'bg-blue-500/15 font-medium text-blue-700 dark:text-blue-300'
				: 'text-zinc-700 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800/70'}"
		>
			<span class="flex items-center gap-2">
				<Sparkles class="h-3.5 w-3.5 shrink-0 text-pink-500" />
				<span class="truncate">Automations (v2)</span>
			</span>
			{#if bridge.behaviors?.available}
				<span class="font-mono text-[10px] text-zinc-500 tabular-nums">{v2Count}</span>
			{:else}
				<span class="text-[9px] uppercase text-zinc-400">n/a</span>
			{/if}
		</a>
	</nav>
</aside>
