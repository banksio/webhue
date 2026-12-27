<script lang="ts">
	import type { BridgeState, RuleAction } from '#lib/hue/types.ts';
	import { parseAddress } from '#lib/hue/address.ts';
	import { describeAction } from '#lib/hue/describe.ts';
	import { nodeHref } from '#lib/utils/format.ts';

	interface Props {
		action: RuleAction;
		state: BridgeState;
	}
	let { action, state }: Props = $props();

	let parsed = $derived(parseAddress(action.address));
	let description = $derived(describeAction(action, state));
	let sceneId = $derived(typeof action.body?.scene === 'string' ? action.body.scene : null);
</script>

<div class="flex flex-col justify-between gap-1 px-3 py-2 text-xs">
	<div class="font-medium text-zinc-900 dark:text-zinc-100">{description}</div>
	<div class="flex flex-wrap items-center gap-2 font-mono text-[10px] text-zinc-500">
		<span class="rounded bg-blue-500/15 px-1 font-semibold text-blue-700 dark:text-blue-300">{action.method}</span>
		{#if parsed && parsed.type !== 'config'}
			<a href={nodeHref(parsed.nodeKey)} class="hover:text-blue-600 hover:underline dark:hover:text-blue-400">
				{action.address}
			</a>
		{:else}
			<span>{action.address}</span>
		{/if}
		{#if sceneId}
			<a href="#/scenes/{encodeURIComponent(sceneId)}" class="rounded bg-teal-500/15 px-1 text-teal-700 hover:underline dark:text-teal-300">
				scene/{sceneId}
			</a>
		{/if}
		<span class="text-zinc-400">{JSON.stringify(action.body)}</span>
	</div>
</div>
