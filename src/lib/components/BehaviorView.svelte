<script lang="ts">
	import type { BehaviorInstance, BehaviorScript } from '#lib/hue/types.ts';
	import { collectRids } from '#lib/analysis/index.ts';
	import { nodeHref } from '#lib/utils/format.ts';
	import JsonView from './JsonView.svelte';

	interface Props {
		instance: BehaviorInstance;
		script?: BehaviorScript;
		v2ToV1: Record<string, string>;
		v2Names: Record<string, string>;
	}
	let { instance, script, v2ToV1, v2Names }: Props = $props();

	let targets = $derived(
		Array.from(collectRids(instance.configuration)).map((rid) => ({
			rid,
			name: v2Names[rid] ?? v2ToV1[rid] ?? rid,
			v1Key: v2ToV1[rid]
		}))
	);
</script>

<div class="space-y-2 rounded border border-zinc-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<div class="flex items-center gap-2">
				<span class="font-semibold text-zinc-900 dark:text-zinc-100">
					{instance.metadata?.name ?? script?.metadata?.name ?? instance.id}
				</span>
				<span class="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase {instance.enabled
					? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
					: 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'}">
					{instance.enabled ? 'enabled' : 'disabled'}
				</span>
				<span class="rounded bg-pink-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-pink-700 dark:text-pink-300">
					read-only v2
				</span>
			</div>
			<div class="mt-0.5 text-[11px] text-zinc-500">
				Template: <span class="font-medium text-zinc-700 dark:text-zinc-300">{script?.metadata?.name ?? instance.script_id}</span>
				{#if script?.metadata?.category}
					· {script.metadata.category}
				{/if}
			</div>
		</div>
		<span class="font-mono text-[10px] text-zinc-400">{instance.id.slice(0, 12)}</span>
	</div>

	{#if targets.length > 0}
		<div class="flex flex-wrap items-center gap-1.5 pt-1">
			<span class="text-[10px] uppercase text-zinc-500">Targets:</span>
			{#each targets as t}
				{#if t.v1Key}
					<a
						href={nodeHref(t.v1Key)}
						class="rounded border border-pink-500/30 bg-pink-500/10 px-1.5 py-0.5 text-[11px] font-medium text-pink-700 hover:underline dark:text-pink-300"
					>
						{t.name}
					</a>
				{:else}
					<span class="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
						{t.name}
					</span>
				{/if}
			{/each}
		</div>
	{/if}

	<JsonView data={instance} title="v2 instance JSON" />
</div>
