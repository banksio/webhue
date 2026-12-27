<script lang="ts">
	import type { BridgeState, ResourceLink } from '#lib/hue/types.ts';
	import { parseAddress } from '#lib/hue/address.ts';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { settings } from '#lib/stores/settings.svelte.ts';
	import { nodeHref, nodeTypeColor } from '#lib/utils/format.ts';
	import { Trash2 } from '@lucide/svelte';

	interface Props {
		id: string;
		resourcelink: ResourceLink;
		state: BridgeState;
	}
	let { id, resourcelink, state }: Props = $props();

	let ownerName = $derived(
		resourcelink.owner
			? (bridge.index?.appLabels[resourcelink.owner] ?? `Deleted (${resourcelink.owner.slice(0, 8)})`)
			: '—'
	);

	async function removeLink() {
		const ok = await bridge.requestWrite({
			method: 'DELETE',
			path: `/resourcelinks/${id}`,
			title: `Delete resourcelink "${resourcelink.name}"`,
			description: `Deletes resourcelink bundle #${id}. Note: Hue bridges may leave linked resources behind depending on recycle flags.`
		});
		if (ok) window.location.hash = '#/resourcelinks';
	}
</script>

<div class="space-y-4">
	<div class="rounded border border-zinc-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
		{#if resourcelink.description}
			<p class="mb-2 text-zinc-600 dark:text-zinc-400">{resourcelink.description}</p>
		{/if}
		<dl class="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Class ID</dt>
				<dd class="mt-0.5 font-mono">{resourcelink.classid ?? '—'}</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Recycle</dt>
				<dd class="mt-0.5 font-mono">{resourcelink.recycle ? 'yes' : 'no'}</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Linked items</dt>
				<dd class="mt-0.5 font-mono">{resourcelink.links?.length ?? 0}</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Owner app</dt>
				<dd class="mt-0.5">
					{#if resourcelink.owner}
						<a href="#/apps/{encodeURIComponent(resourcelink.owner)}" class="text-blue-600 hover:underline dark:text-blue-400">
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
					onclick={removeLink}
					class="inline-flex items-center gap-1 rounded border border-red-600 bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
				>
					<Trash2 class="h-3.5 w-3.5" />
					Delete resourcelink
				</button>
			</div>
		{/if}
	</div>

	<div class="rounded border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
		<div class="border-b border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-800 dark:border-zinc-800 dark:text-zinc-200">
			Bundled links ({resourcelink.links?.length ?? 0})
		</div>
		<ul class="divide-y divide-zinc-100 text-xs dark:divide-zinc-800/80">
			{#each resourcelink.links ?? [] as raw}
				{@const parsed = parseAddress(raw)}
				{@const node = parsed ? bridge.index?.nodes[parsed.nodeKey] : undefined}
				{@const color = nodeTypeColor(node?.type ?? 'config')}
				<li class="flex items-center justify-between gap-2 px-3 py-1.5">
					<div class="flex items-center gap-2">
						{#if parsed}
							<span class="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase {color.badge}">
								{color.label}
							</span>
							<a
								href={nodeHref(parsed.nodeKey)}
								class="font-medium hover:underline {node?.missing ? 'text-red-500' : 'text-zinc-900 dark:text-zinc-100'}"
							>
								{node?.label ?? parsed.nodeKey}
							</a>
							{#if node?.missing}
								<span class="rounded bg-red-500/15 px-1 text-[10px] font-medium text-red-700 dark:text-red-300">
									missing
								</span>
							{/if}
						{:else}
							<span class="font-mono text-zinc-500">{raw}</span>
						{/if}
					</div>
					<span class="font-mono text-[10px] text-zinc-400">{raw}</span>
				</li>
			{/each}
		</ul>
	</div>
</div>
