<script lang="ts">
	import type { BridgeState, Rule } from '#lib/hue/types.ts';
	import { describeRule } from '#lib/hue/describe.ts';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { settings } from '#lib/stores/settings.svelte.ts';
	import ConditionRow from './ConditionRow.svelte';
	import ActionRow from './ActionRow.svelte';
	import RelativeTime from './RelativeTime.svelte';
	import { Power, Trash2 } from '@lucide/svelte';

	interface Props {
		id: string;
		rule: Rule;
		state: BridgeState;
	}
	let { id, rule, state }: Props = $props();

	let summary = $derived(describeRule(rule, state));
	let ownerName = $derived(rule.owner ? (bridge.index?.appLabels[rule.owner] ?? `Deleted (${rule.owner.slice(0, 8)})`) : 'Unknown');
	let isOrphan = $derived(Boolean(rule.owner && !(rule.owner in (state.config?.whitelist ?? {}))));

	async function toggleStatus() {
		const next = rule.status === 'enabled' ? 'disabled' : 'enabled';
		await bridge.requestWrite({
			method: 'PUT',
			path: `/rules/${id}`,
			body: { status: next },
			title: `${next === 'disabled' ? 'Disable' : 'Enable'} rule "${rule.name}"`,
			description: `Sets rule #${id} status to "${next}".`
		});
	}

	async function removeRule() {
		const ok = await bridge.requestWrite({
			method: 'DELETE',
			path: `/rules/${id}`,
			title: `Delete rule "${rule.name}"`,
			description: `Permanently deletes rule #${id} from the bridge.`
		});
		if (ok) window.location.hash = '#/rules';
	}
</script>

<div class="space-y-4">
	<div class="rounded border border-zinc-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
		<div class="mb-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Plain English</div>
		<p class="leading-relaxed text-zinc-900 dark:text-zinc-100">{summary}</p>
		<dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-zinc-100 pt-3 sm:grid-cols-4 dark:border-zinc-800">
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Status</dt>
				<dd class="mt-0.5 font-mono font-semibold {rule.status === 'enabled' ? 'text-emerald-600 dark:text-emerald-400' : rule.status === 'resourcedeleted' ? 'text-red-600 dark:text-red-400' : 'text-zinc-500'}">
					{rule.status}
				</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Last triggered</dt>
				<dd class="mt-0.5"><RelativeTime value={rule.lasttriggered} /></dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Times triggered</dt>
				<dd class="mt-0.5 font-mono tabular-nums">{rule.timestriggered ?? 0}</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Owner app</dt>
				<dd class="mt-0.5">
					{#if rule.owner}
						<a href="#/apps/{encodeURIComponent(rule.owner)}" class="hover:underline {isOrphan ? 'font-semibold text-amber-600 dark:text-amber-400' : 'text-blue-600 dark:text-blue-400'}">
							{ownerName}
						</a>
					{:else}
						<span class="text-zinc-400">—</span>
					{/if}
				</dd>
			</div>
		</dl>

		{#if settings.writesEnabled}
			<div class="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
				<button
					type="button"
					onclick={toggleStatus}
					class="inline-flex items-center gap-1 rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
				>
					<Power class="h-3.5 w-3.5" />
					{rule.status === 'enabled' ? 'Disable rule' : 'Enable rule'}
				</button>
				<button
					type="button"
					onclick={removeRule}
					class="inline-flex items-center gap-1 rounded border border-red-600 bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
				>
					<Trash2 class="h-3.5 w-3.5" />
					Delete rule
				</button>
			</div>
		{/if}
	</div>

	<div class="grid gap-4 lg:grid-cols-2">
		<div class="rounded border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
			<div class="border-b border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-800 dark:border-zinc-800 dark:text-zinc-200">
				Conditions ({rule.conditions.length})
			</div>
			<div class="divide-y divide-zinc-100 dark:divide-zinc-800/80">
				{#each rule.conditions as cond}
					<ConditionRow condition={cond} {state} />
				{/each}
			</div>
		</div>

		<div class="rounded border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
			<div class="border-b border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-800 dark:border-zinc-800 dark:text-zinc-200">
				Actions ({rule.actions.length})
			</div>
			<div class="divide-y divide-zinc-100 dark:divide-zinc-800/80">
				{#each rule.actions as act}
					<ActionRow action={act} {state} />
				{/each}
			</div>
		</div>
	</div>
</div>
