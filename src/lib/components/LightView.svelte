<script lang="ts">
	import type { BridgeState, Light } from '#lib/hue/types.ts';
	import { Activity } from '@lucide/svelte';

	interface Props {
		id: string;
		light: Light;
		state: BridgeState;
	}
	let { id, light, state }: Props = $props();

	let briPct = $derived(typeof light.state?.bri === 'number' ? Math.round((light.state.bri / 254) * 100) : null);
	let kelvin = $derived(typeof light.state?.ct === 'number' && light.state.ct > 0 ? Math.round(1_000_000 / light.state.ct) : null);
	let containingGroups = $derived(
		Object.entries(state.groups ?? {}).filter(([, g]) => g.lights?.includes(id))
	);
</script>

<div class="space-y-4">
	<div class="rounded border border-zinc-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
		<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
			<div class="flex items-center gap-2">
				<span class="h-2.5 w-2.5 rounded-full {light.state?.on ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.7)]' : 'bg-zinc-400/50'}"></span>
				<span class="font-semibold text-zinc-900 dark:text-zinc-100">
					{light.state?.on ? 'On' : 'Off'}{briPct !== null ? ` · ${briPct}%` : ''}{kelvin !== null ? ` · ${kelvin}K` : ''}
				</span>
				{#if light.state?.reachable === false}
					<span class="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
						Unreachable
					</span>
				{/if}
			</div>
			<a
				href="#/trace?light={encodeURIComponent(id)}"
				class="inline-flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700"
			>
				<Activity class="h-3.5 w-3.5" />
				Why did this light change?
			</a>
		</div>

		<dl class="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-zinc-100 pt-2.5 sm:grid-cols-4 dark:border-zinc-800">
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Type</dt>
				<dd class="mt-0.5">{light.type}</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Model</dt>
				<dd class="mt-0.5 font-mono">{light.modelid ?? '—'}</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Product</dt>
				<dd class="mt-0.5">{light.productname ?? '—'}</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Firmware</dt>
				<dd class="mt-0.5 font-mono">{light.swversion ?? '—'}</dd>
			</div>
		</dl>

		{#if containingGroups.length > 0}
			<div class="mt-3 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
				<div class="mb-1.5 text-[10px] font-semibold uppercase text-zinc-500">Rooms / Zones</div>
				<div class="flex flex-wrap gap-1.5">
					{#each containingGroups as [gid, g]}
						<a
							href="#/groups/{encodeURIComponent(gid)}"
							class="rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-700 hover:underline dark:text-sky-300"
						>
							{g.name}
						</a>
					{/each}
				</div>
			</div>
		{/if}
	</div>
</div>
