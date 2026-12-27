<script lang="ts">
	import type { BridgeState, Group } from '#lib/hue/types.ts';

	interface Props {
		id: string;
		group: Group;
		state: BridgeState;
	}
	let { id, group, state }: Props = $props();
</script>

<div class="space-y-4">
	<div class="rounded border border-zinc-200 bg-white p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
		<dl class="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Type</dt>
				<dd class="mt-0.5 font-mono font-medium">{group.type}{id === '0' ? ' (implicit)' : ''}</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Class</dt>
				<dd class="mt-0.5">{group.class ?? '—'}</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">State</dt>
				<dd class="mt-0.5 font-mono">
					{group.state?.all_on ? 'all on' : group.state?.any_on ? 'some on' : 'all off'}
				</dd>
			</div>
			<div>
				<dt class="text-[10px] uppercase text-zinc-500">Lights</dt>
				<dd class="mt-0.5 font-mono">{group.lights?.length ?? 0}</dd>
			</div>
		</dl>
	</div>

	<div class="rounded border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
		<div class="border-b border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-800 dark:border-zinc-800 dark:text-zinc-200">
			Member lights ({group.lights?.length ?? 0})
		</div>
		{#if (group.lights?.length ?? 0) === 0}
			<div class="px-3 py-3 text-xs text-zinc-500">No lights in this group.</div>
		{:else}
			<div class="flex flex-wrap gap-1.5 p-3 text-xs">
				{#each group.lights ?? [] as lid}
					{@const light = state.lights[lid]}
					<a
						href="#/lights/{encodeURIComponent(lid)}"
						class="inline-flex items-center gap-1.5 rounded border border-zinc-200 bg-zinc-50 px-2 py-1 hover:border-amber-400 dark:border-zinc-700 dark:bg-zinc-950"
					>
						<span class="h-2 w-2 rounded-full {light?.state?.on ? 'bg-amber-400' : 'bg-zinc-400/50'}"></span>
						<span class="font-medium {light ? 'text-zinc-900 dark:text-zinc-100' : 'text-red-500'}">
							{light?.name ?? `Light ${lid} (missing)`}
						</span>
						<span class="font-mono text-[10px] text-zinc-400">#{lid}</span>
					</a>
				{/each}
			</div>
		{/if}
	</div>
</div>
