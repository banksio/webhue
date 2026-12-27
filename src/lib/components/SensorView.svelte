<script lang="ts">
	import type { BridgeState, Sensor } from '#lib/hue/types.ts';
	import { isClipSensor } from '#lib/analysis/index.ts';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { settings } from '#lib/stores/settings.svelte.ts';
	import RelativeTime from './RelativeTime.svelte';
	import { Trash2 } from '@lucide/svelte';

	interface Props {
		id: string;
		sensor: Sensor;
		state: BridgeState;
	}
	let { id, sensor, state }: Props = $props();

	let clip = $derived(isClipSensor(sensor));
	let ownerName = $derived(sensor.owner ? (bridge.index?.appLabels[sensor.owner] ?? `Deleted (${sensor.owner.slice(0, 8)})`) : '—');
	let lastUpdated = $derived(typeof sensor.state?.lastupdated === 'string' ? sensor.state.lastupdated : null);

	async function removeSensor() {
		const ok = await bridge.requestWrite({
			method: 'DELETE',
			path: `/sensors/${id}`,
			title: `Delete CLIP sensor "${sensor.name}"`,
			description: `Permanently deletes virtual CLIP sensor #${id}.`
		});
		if (ok) window.location.hash = '#/sensors';
	}
</script>

<div class="rounded border border-zinc-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
	<dl class="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
		<div>
			<dt class="text-[10px] uppercase text-zinc-500">Type</dt>
			<dd class="mt-0.5 font-mono font-medium">{sensor.type}</dd>
		</div>
		<div>
			<dt class="text-[10px] uppercase text-zinc-500">Model</dt>
			<dd class="mt-0.5 font-mono">{sensor.modelid ?? '—'}</dd>
		</div>
		<div>
			<dt class="text-[10px] uppercase text-zinc-500">Battery</dt>
			<dd class="mt-0.5 font-mono {typeof sensor.config?.battery === 'number' && sensor.config.battery < 20 ? 'font-bold text-amber-600 dark:text-amber-400' : ''}">
				{typeof sensor.config?.battery === 'number' ? `${sensor.config.battery}%` : '—'}
			</dd>
		</div>
		<div>
			<dt class="text-[10px] uppercase text-zinc-500">Last updated</dt>
			<dd class="mt-0.5"><RelativeTime value={lastUpdated} /></dd>
		</div>
		<div>
			<dt class="text-[10px] uppercase text-zinc-500">Reachable</dt>
			<dd class="mt-0.5 font-mono">{sensor.config?.reachable === false ? 'no' : sensor.config?.reachable === true ? 'yes' : '—'}</dd>
		</div>
		<div>
			<dt class="text-[10px] uppercase text-zinc-500">Owner app</dt>
			<dd class="mt-0.5">
				{#if sensor.owner}
					<a href="#/apps/{encodeURIComponent(sensor.owner)}" class="text-blue-600 hover:underline dark:text-blue-400">
						{ownerName}
					</a>
				{:else}
					—
				{/if}
			</dd>
		</div>
	</dl>

	{#if sensor.state}
		<div class="mt-3 border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
			<div class="mb-1 text-[10px] font-semibold uppercase text-zinc-500">Current state</div>
			<div class="flex flex-wrap gap-2 font-mono text-[11px]">
				{#each Object.entries(sensor.state) as [k, v]}
					{#if k !== 'lastupdated'}
						<span class="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 dark:border-zinc-700 dark:bg-zinc-950">
							<span class="text-zinc-500">{k}:</span> <span class="font-semibold">{JSON.stringify(v)}</span>
						</span>
					{/if}
				{/each}
			</div>
		</div>
	{/if}

	{#if settings.writesEnabled && clip}
		<div class="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
			<button
				type="button"
				onclick={removeSensor}
				class="inline-flex items-center gap-1 rounded border border-red-600 bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
			>
				<Trash2 class="h-3.5 w-3.5" />
				Delete CLIP sensor
			</button>
		</div>
	{/if}
</div>
