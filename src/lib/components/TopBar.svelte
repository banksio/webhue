<script lang="ts">
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { settings } from '#lib/stores/settings.svelte.ts';
	import { downloadTextFile } from '#lib/utils/format.ts';
	import ThemeToggle from './ThemeToggle.svelte';
	import {
		Download,
		Lock,
		Menu,
		RefreshCw,
		ShieldAlert,
		Unplug
	} from '@lucide/svelte';

	function exportRedacted() {
		const json = bridge.exportJson();
		if (!json) return;
		const name = (bridge.state?.config?.name ?? 'hue-bridge')
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, '-');
		downloadTextFile(`${name}-redacted.json`, json);
	}

	function toggleAutoRefresh() {
		settings.autoRefresh = !settings.autoRefresh;
		bridge.syncAutoRefresh();
	}
</script>

<header class="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-zinc-200 bg-white px-3 dark:border-zinc-800 dark:bg-zinc-900">
	<div class="flex min-w-0 items-center gap-2.5">
		<button
			type="button"
			onclick={() => (settings.sidebarOpen = !settings.sidebarOpen)}
			aria-label="Toggle sidebar"
			class="rounded p-1 text-zinc-600 hover:bg-zinc-100 md:hidden dark:text-zinc-300 dark:hover:bg-zinc-800"
		>
			<Menu class="h-4 w-4" />
		</button>

		<a href="#/" class="flex items-center gap-1.5 font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
			<span class="flex h-5 w-5 items-center justify-center rounded bg-amber-500 text-[11px] font-bold text-zinc-950">H</span>
			<span class="text-sm">WebHue</span>
		</a>

		{#if bridge.state}
			<span class="hidden h-4 w-px bg-zinc-200 sm:inline-block dark:bg-zinc-700"></span>
			<div class="hidden min-w-0 items-center gap-2 sm:flex">
				<span class="truncate text-xs font-medium text-zinc-700 dark:text-zinc-200">
					{bridge.state.config?.name ?? 'Hue Bridge'}
				</span>
				{#if bridge.host && bridge.source === 'bridge'}
					<span class="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">{bridge.host}</span>
				{/if}
				{#if bridge.source === 'bridge'}
					<span class="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
						Live
					</span>
				{:else if bridge.source === 'demo'}
					<span class="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
						Demo
					</span>
				{:else if bridge.source === 'import'}
					<span class="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
						Import
					</span>
				{/if}
			</div>
		{/if}

		{#if bridge.sceneProgress.active}
			<span class="hidden items-center gap-1.5 rounded border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-[10px] font-medium text-teal-700 lg:inline-flex dark:text-teal-300">
				<RefreshCw class="h-2.5 w-2.5 animate-spin" />
				Scenes {bridge.sceneProgress.done}/{bridge.sceneProgress.total}
			</span>
		{/if}
	</div>

	<div class="flex items-center gap-1.5">
		{#if bridge.state}
			{#if bridge.source === 'bridge'}
				<button
					type="button"
					onclick={() => bridge.refresh()}
					disabled={bridge.loading}
					title="Refresh bridge state"
					class="inline-flex h-7 items-center gap-1 rounded border border-zinc-300 bg-white px-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
				>
					<RefreshCw class="h-3.5 w-3.5 {bridge.loading ? 'animate-spin' : ''}" />
					<span class="hidden lg:inline">Refresh</span>
				</button>

				<button
					type="button"
					onclick={toggleAutoRefresh}
					title="Toggle 10s auto-refresh"
					class="hidden h-7 items-center gap-1 rounded border px-2 text-[11px] font-medium lg:inline-flex {settings.autoRefresh
						? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
						: 'border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800'}"
				>
					Auto 10s: {settings.autoRefresh ? 'On' : 'Off'}
				</button>
			{/if}

			<button
				type="button"
				onclick={exportRedacted}
				title="Export redacted JSON (whitelist keys replaced with app-1, app-2...)"
				class="inline-flex h-7 items-center gap-1 rounded border border-zinc-300 bg-white px-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
			>
				<Download class="h-3.5 w-3.5" />
				<span class="hidden xl:inline">Export</span>
			</button>

			<button
				type="button"
				onclick={() => (settings.writesEnabled = !settings.writesEnabled)}
				title={settings.writesEnabled
					? 'Writes enabled (session only). Every write still asks for confirmation.'
					: 'Read-only mode. Click to unlock guarded write actions.'}
				class="inline-flex h-7 items-center gap-1 rounded border px-2 text-xs font-semibold transition-colors {settings.writesEnabled
					? 'border-red-600 bg-red-600 text-white hover:bg-red-700'
					: 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800'}"
			>
				{#if settings.writesEnabled}
					<ShieldAlert class="h-3.5 w-3.5" />
					<span>Writes ON</span>
				{:else}
					<Lock class="h-3.5 w-3.5 text-zinc-500" />
					<span class="hidden sm:inline">Read-only</span>
				{/if}
			</button>

			<button
				type="button"
				onclick={() => bridge.disconnectView()}
				title="Switch bridge / return to Connect screen"
				class="inline-flex h-7 items-center rounded border border-zinc-300 bg-white px-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
			>
				<Unplug class="h-3.5 w-3.5" />
			</button>
		{/if}

		<ThemeToggle />
	</div>
</header>
