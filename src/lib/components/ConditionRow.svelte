<script lang="ts">
	import type { BridgeState, RuleCondition } from '#lib/hue/types.ts';
	import { parseAddress } from '#lib/hue/address.ts';
	import { describeCondition } from '#lib/hue/describe.ts';
	import { nodeHref } from '#lib/utils/format.ts';

	interface Props {
		condition: RuleCondition;
		state: BridgeState;
	}
	let { condition, state }: Props = $props();

	let parsed = $derived(parseAddress(condition.address));
	let description = $derived(describeCondition(condition, state));
</script>

<div class="flex flex-col justify-between gap-1 px-3 py-2 text-xs sm:flex-row sm:items-center">
	<div class="min-w-0">
		<div class="font-medium text-zinc-900 dark:text-zinc-100">{description}</div>
		<div class="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[10px] text-zinc-500">
			{#if parsed && parsed.type !== 'config'}
				<a href={nodeHref(parsed.nodeKey)} class="hover:text-blue-600 hover:underline dark:hover:text-blue-400">
					{condition.address}
				</a>
			{:else}
				<span>{condition.address}</span>
			{/if}
			<span class="rounded bg-amber-500/15 px-1 text-amber-800 dark:text-amber-300">{condition.operator}</span>
			{#if condition.value !== undefined}
				<span class="rounded bg-zinc-100 px-1 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">{condition.value}</span>
			{/if}
		</div>
	</div>
</div>
