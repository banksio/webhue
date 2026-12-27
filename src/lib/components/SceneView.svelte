<script lang="ts">
	import type { BridgeState, Scene } from '#lib/hue/types.ts';
	import { describeActionBody } from '#lib/hue/describe.ts';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { settings } from '#lib/stores/settings.svelte.ts';
	import { Trash2 } from '@lucide/svelte';

	interface Props {
		id: string;
		scene: Scene;
		state: BridgeState;
	}
	let { id, scene, state }: Props = $props();

	let groupName = $derived(scene.group ? (state.groups[scene.group]?.name ?? `Group ${scene.group} (missing)`) : '—');
	let ownerName = $derived(scene.owner ? (bridge.index?.appLabels[scene.owner] ?? `Deleted (${scene.owner.slice(0, 8)})`) : 'Unknown');

	async function removeScene() {
		const ok = await bridge.requestWrite({
			method: 'DELETE',
			path: `/scenes/${id}`,
			title: `Delete scene "${scene.name}"`,
			description: `Permanently deletes scene "${id}".`
		});
		if (ok) window.location.hash = '#/scenes';
	}
</script>

<div class="space-y-4">
	<div class="rounded border border-zinc-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
		<dl class="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Type</dt>
				<dd class="mt-0.5 font-mono">{scene.type ?? 'Scene'}</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Group</dt>
				<dd class="mt-0.5">
					{#if scene.group}
						<a href="#/groups/{encodeURIComponent(scene.group)}" class="text-blue-600 hover:underline dark:text-blue-400">
							{groupName}
						</a>
					{:else}
						—
					{/if}
				</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Recycle</dt>
				<dd class="mt-0.5 font-mono">{scene.recycle ? 'yes' : 'no'}</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Owner app</dt>
				<dd class="mt-0.5">
					{#if scene.owner}
						<a href="#/apps/{encodeURIComponent(scene.owner)}" class="text-blue-600 hover:underline dark:text-blue-400">
							{ownerName}
						</a>
					{:else}
						—
					{/if}
				</dd>
			</div>
		</dl>

		{#if settings.writesEnabled}
			<div class="mt-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
				<button
					type="button"
					onclick={removeScene}
					class="inline-flex items-center gap-1 rounded border border-red-600 bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
				>
					<Trash2 class="h-3.5 w-3.5" />
					Delete scene
				</button>
			</div>
		{/if}
	</div>

	<div class="rounded border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
		<div class="border-b border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-800 dark:border-zinc-800 dark:text-zinc-200">
			Light states ({Object.keys(scene.lightstates ?? {}).length})
		</div>
		{#if scene.lightstates && Object.keys(scene.lightstates).length > 0}
			<table class="w-full text-left text-xs">
				<thead class="border-b border-zinc-200 bg-zinc-50 text-[10px] uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60">
					<tr>
						<th class="px-3 py-1.5">Light</th>
						<th class="px-3 py-1.5">Target state</th>
					</tr>
				</thead>
				<tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">
					{#each Object.entries(scene.lightstates) as [lid, ls]}
						{@const light = state.lights[lid]}
						<tr>
							<td class="px-3 py-1.5">
								<a href="#/lights/{encodeURIComponent(lid)}" class="font-medium hover:underline {light ? 'text-blue-600 dark:text-blue-400' : 'text-red-500'}">
									{light?.name ?? `Light ${lid} (missing)`}
								</a>
							</td>
							<td class="px-3 py-1.5 font-mono text-[11px] text-zinc-700 dark:text-zinc-300">
								{describeActionBody(ls as Record<string, unknown>, state, 'lights')}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{:else}
			<div class="px-3 py-3 text-xs text-zinc-500">
				No lightstates loaded for this scene yet. On a live bridge, details load in the background after initial sync.
			</div>
		{/if}
	</div>
</div>
