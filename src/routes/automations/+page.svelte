<script lang="ts">
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import V2Notice from '#lib/components/V2Notice.svelte';
	import BehaviorView from '#lib/components/BehaviorView.svelte';
	import type { BehaviorScript } from '#lib/hue/types.ts';
	import { Sparkles } from '@lucide/svelte';

	let scriptMap = $derived.by(() => {
		const map = new Map<string, BehaviorScript>();
		if (bridge.behaviors?.available) {
			for (const s of bridge.behaviors.scripts) map.set(s.id, s);
		}
		return map;
	});
</script>

<div class="mx-auto max-w-5xl space-y-4 p-4">
	<div>
		<h1 class="flex items-center gap-2 text-base font-bold text-zinc-900 dark:text-zinc-100">
			<Sparkles class="h-4 w-4 text-pink-500" />
			Hue app automations (v2)
		</h1>
		<p class="text-xs text-zinc-500">
			Best-effort read-only view of CLIP v2 <code class="font-mono">behavior_instance</code> resources (Wake up, Go to sleep, Coming home, newer accessory automations).
		</p>
	</div>

	{#if !bridge.state}
		<div class="rounded border border-zinc-200 bg-white p-6 text-center text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
			<p class="mb-3 text-zinc-600 dark:text-zinc-400">Connect to a live Hue bridge to attempt loading v2 automations.</p>
			<a href="#/" class="rounded bg-blue-600 px-3 py-1.5 font-semibold text-white">Connect bridge</a>
		</div>
	{:else if bridge.behaviors?.available}
		{#if bridge.behaviors.instances.length === 0}
			<div class="rounded border border-zinc-200 bg-white p-6 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/60">
				Connected to CLIP v2, and no <code class="font-mono">behavior_instance</code> automations were found.
			</div>
		{:else}
			<div class="space-y-3">
				{#each bridge.behaviors.instances as inst (inst.id)}
					<BehaviorView
						instance={inst}
						script={scriptMap.get(inst.script_id)}
						v2ToV1={bridge.behaviors.v2ToV1}
						v2Names={bridge.behaviors.v2Names}
					/>
				{/each}
			</div>
		{/if}
	{:else}
		<V2Notice allowDismiss={false} />
	{/if}
</div>
