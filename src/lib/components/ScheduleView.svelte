<script lang="ts">
	import type { BridgeState, Schedule } from '#lib/hue/types.ts';
	import { parseScheduleTime } from '#lib/hue/schedule-time.ts';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { settings } from '#lib/stores/settings.svelte.ts';
	import ActionRow from './ActionRow.svelte';
	import RelativeTime from './RelativeTime.svelte';
	import { Power, Trash2 } from '@lucide/svelte';

	interface Props {
		id: string;
		schedule: Schedule;
		state: BridgeState;
	}
	let { id, schedule, state }: Props = $props();

	let parsedTime = $derived(parseScheduleTime(schedule.localtime ?? schedule.time));
	let ownerName = $derived(schedule.owner ? (bridge.index?.appLabels[schedule.owner] ?? `Deleted (${schedule.owner.slice(0, 8)})`) : 'Unknown');

	async function toggleStatus() {
		const next = schedule.status === 'enabled' ? 'disabled' : 'enabled';
		await bridge.requestWrite({
			method: 'PUT',
			path: `/schedules/${id}`,
			body: { status: next },
			title: `${next === 'disabled' ? 'Disable' : 'Enable'} schedule "${schedule.name}"`
		});
	}

	async function removeSchedule() {
		const ok = await bridge.requestWrite({
			method: 'DELETE',
			path: `/schedules/${id}`,
			title: `Delete schedule "${schedule.name}"`,
			description: `Permanently deletes schedule #${id}.`
		});
		if (ok) window.location.hash = '#/schedules';
	}
</script>

<div class="space-y-4">
	<div class="rounded border border-zinc-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
		{#if schedule.description}
			<p class="mb-2 text-zinc-600 dark:text-zinc-400">{schedule.description}</p>
		{/if}
		<dl class="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Schedule</dt>
				<dd class="mt-0.5 font-medium text-zinc-900 dark:text-zinc-100">{parsedTime.description}</dd>
				<dd class="font-mono text-[10px] text-zinc-500">{schedule.localtime ?? schedule.time ?? '—'}</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Status</dt>
				<dd class="mt-0.5 font-mono font-semibold {schedule.status === 'enabled' ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-500'}">
					{schedule.status ?? 'unknown'}
				</dd>
				{#if parsedTime.isExpired}
					<dd class="text-[10px] font-medium text-amber-600 dark:text-amber-400">Expired (in the past)</dd>
				{/if}
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Next run (est.)</dt>
				<dd class="mt-0.5">
					{#if parsedTime.nextRun}
						<RelativeTime value={parsedTime.nextRun} />
					{:else}
						<span class="text-zinc-400">—</span>
					{/if}
				</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Owner app</dt>
				<dd class="mt-0.5">
					{#if schedule.owner}
						<a href="#/apps/{encodeURIComponent(schedule.owner)}" class="text-blue-600 hover:underline dark:text-blue-400">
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
					class="inline-flex items-center gap-1 rounded border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
				>
					<Power class="h-3.5 w-3.5" />
					{schedule.status === 'enabled' ? 'Disable schedule' : 'Enable schedule'}
				</button>
				<button
					type="button"
					onclick={removeSchedule}
					class="inline-flex items-center gap-1 rounded border border-red-600 bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
				>
					<Trash2 class="h-3.5 w-3.5" />
					Delete schedule
				</button>
			</div>
		{/if}
	</div>

	<div class="rounded border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
		<div class="border-b border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-800 dark:border-zinc-800 dark:text-zinc-200">
			Command
		</div>
		<ActionRow action={schedule.command} {state} />
	</div>
</div>
