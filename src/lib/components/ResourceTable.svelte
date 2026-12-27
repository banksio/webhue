<script lang="ts">
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import type { ResourceType } from '#lib/hue/types.ts';
	import { nodeHref } from '#lib/utils/format.ts';
	import { parseScheduleTime } from '#lib/hue/schedule-time.ts';
	import RelativeTime from './RelativeTime.svelte';
	import FindingBadge from './FindingBadge.svelte';
	import { ArrowUpDown, Search } from '@lucide/svelte';

	interface Props {
		type: ResourceType;
	}
	let { type }: Props = $props();

	let search = $state('');
	let sortKey = $state<'id' | 'name' | 'status' | 'lasttriggered' | 'timestriggered'>('name');
	let sortAsc = $state(true);

	function toggleSort(key: typeof sortKey) {
		if (sortKey === key) sortAsc = !sortAsc;
		else {
			sortKey = key;
			sortAsc = key === 'lasttriggered' || key === 'timestriggered' ? false : true;
		}
	}

	interface Row {
		id: string;
		key: string;
		name: string;
		status: string;
		owner: string;
		ownerIsOrphan: boolean;
		extra: string;
		lasttriggered: string;
		timestriggered: number;
		errors: number;
		warns: number;
		infos: number;
	}

	let rows = $derived.by((): Row[] => {
		if (!bridge.state || !bridge.index) return [];
		const bucket = bridge.state[type] as Record<string, Record<string, unknown>>;
		const whitelist = bridge.state.config?.whitelist ?? {};
		const q = search.trim().toLowerCase();

		const list: Row[] = Object.entries(bucket ?? {}).map(([id, item]) => {
			const key = `${type}/${id}`;
			const fc = bridge.findingCountsByRef[key] ?? { error: 0, warn: 0, info: 0 };
			const ownerKey = typeof item.owner === 'string' ? item.owner : '';
			const owner = ownerKey
				? (bridge.index?.appLabels[ownerKey] ?? `Deleted (${ownerKey.slice(0, 6)})`)
				: '—';
			const ownerIsOrphan = Boolean(ownerKey && !(ownerKey in whitelist));

			let status = typeof item.status === 'string' ? item.status : '';
			let extra = typeof item.type === 'string' ? item.type : '';
			if (type === 'lights') {
				const st = item.state as { on?: boolean; bri?: number; reachable?: boolean } | undefined;
				status = st?.reachable === false ? 'unreachable' : st?.on ? 'on' : 'off';
				extra = typeof st?.bri === 'number' ? `${Math.round((st.bri / 254) * 100)}% bri` : String(item.type ?? '');
			} else if (type === 'groups') {
				const st = item.state as { all_on?: boolean; any_on?: boolean } | undefined;
				status = st?.all_on ? 'all on' : st?.any_on ? 'some on' : 'off';
				const lights = Array.isArray(item.lights) ? item.lights.length : 0;
				extra = `${lights} light${lights === 1 ? '' : 's'}`;
			} else if (type === 'schedules') {
				extra = parseScheduleTime((item.localtime ?? item.time) as string | undefined).description;
			} else if (type === 'scenes') {
				const gid = typeof item.group === 'string' ? item.group : '';
				extra = gid ? (bridge.state?.groups[gid]?.name ?? `group ${gid}`) : 'LightScene';
			} else if (type === 'sensors') {
				const cfg = item.config as { battery?: number } | undefined;
				status = typeof cfg?.battery === 'number' ? `${cfg.battery}% bat` : '';
			} else if (type === 'resourcelinks') {
				const links = Array.isArray(item.links) ? item.links.length : 0;
				extra = `${links} link${links === 1 ? '' : 's'}`;
			}

			return {
				id,
				key,
				name: typeof item.name === 'string' && item.name ? item.name : `${type.slice(0, -1)} ${id}`,
				status,
				owner,
				ownerIsOrphan,
				extra,
				lasttriggered: typeof item.lasttriggered === 'string' ? item.lasttriggered : '',
				timestriggered: typeof item.timestriggered === 'number' ? item.timestriggered : 0,
				errors: fc.error,
				warns: fc.warn,
				infos: fc.info
			};
		});

		const filtered = list.filter(
			(r) =>
				!q ||
				r.name.toLowerCase().includes(q) ||
				r.id.toLowerCase().includes(q) ||
				r.owner.toLowerCase().includes(q) ||
				r.extra.toLowerCase().includes(q) ||
				r.status.toLowerCase().includes(q)
		);

		filtered.sort((a, b) => {
			let cmp = 0;
			if (sortKey === 'timestriggered') cmp = a.timestriggered - b.timestriggered;
			else if (sortKey === 'lasttriggered') cmp = a.lasttriggered.localeCompare(b.lasttriggered);
			else cmp = String(a[sortKey]).localeCompare(String(b[sortKey]), undefined, { numeric: true });
			return sortAsc ? cmp : -cmp;
		});

		return filtered;
	});
</script>

<div class="space-y-2.5">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="relative w-full max-w-xs">
			<Search class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
			<input
				type="search"
				bind:value={search}
				placeholder="Filter {type}…"
				class="h-7 w-full rounded border border-zinc-300 bg-white pl-7 pr-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
			/>
		</div>
		<span class="font-mono text-[11px] text-zinc-500">{rows.length} item{rows.length === 1 ? '' : 's'}</span>
	</div>

	<div class="overflow-x-auto rounded border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
		<table class="w-full border-collapse text-left text-xs">
			<thead class="border-b border-zinc-200 bg-zinc-50 text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/60">
				<tr>
					<th class="px-2.5 py-2">
						<button type="button" onclick={() => toggleSort('id')} class="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-white">
							ID <ArrowUpDown class="h-2.5 w-2.5" />
						</button>
					</th>
					<th class="px-2.5 py-2">
						<button type="button" onclick={() => toggleSort('name')} class="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-white">
							Name <ArrowUpDown class="h-2.5 w-2.5" />
						</button>
					</th>
					<th class="px-2.5 py-2">
						<button type="button" onclick={() => toggleSort('status')} class="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-white">
							Status <ArrowUpDown class="h-2.5 w-2.5" />
						</button>
					</th>
					<th class="px-2.5 py-2">Details</th>
					{#if type !== 'lights' && type !== 'groups'}
						<th class="px-2.5 py-2">Owner</th>
					{/if}
					{#if type === 'rules'}
						<th class="px-2.5 py-2">
							<button type="button" onclick={() => toggleSort('lasttriggered')} class="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-white">
								Last triggered <ArrowUpDown class="h-2.5 w-2.5" />
							</button>
						</th>
						<th class="px-2.5 py-2 text-right">
							<button type="button" onclick={() => toggleSort('timestriggered')} class="inline-flex items-center gap-1 hover:text-zinc-900 dark:hover:text-white">
								Count <ArrowUpDown class="h-2.5 w-2.5" />
							</button>
						</th>
					{/if}
					<th class="px-2.5 py-2">Findings</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-zinc-100 dark:divide-zinc-800/80">
				{#each rows as row (row.key)}
					<tr class="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
						<td class="whitespace-nowrap px-2.5 py-1.5 font-mono text-[11px] text-zinc-500">{row.id}</td>
						<td class="px-2.5 py-1.5 font-medium">
							<a href={nodeHref(row.key)} class="text-zinc-900 hover:text-blue-600 hover:underline dark:text-zinc-100 dark:hover:text-blue-400">
								{row.name}
							</a>
						</td>
						<td class="whitespace-nowrap px-2.5 py-1.5 font-mono text-[11px]">
							<span class="{row.status === 'enabled' || row.status === 'on' || row.status === 'all on'
								? 'text-emerald-600 dark:text-emerald-400'
								: row.status === 'resourcedeleted' || row.status === 'unreachable'
									? 'text-red-600 dark:text-red-400'
									: 'text-zinc-500'}">
								{row.status || '—'}
							</span>
						</td>
						<td class="px-2.5 py-1.5 text-[11px] text-zinc-600 dark:text-zinc-400">{row.extra || '—'}</td>
						{#if type !== 'lights' && type !== 'groups'}
							<td class="whitespace-nowrap px-2.5 py-1.5 text-[11px] {row.ownerIsOrphan ? 'font-semibold text-amber-600 dark:text-amber-400' : 'text-zinc-600 dark:text-zinc-400'}">
								{row.owner}
							</td>
						{/if}
						{#if type === 'rules'}
							<td class="whitespace-nowrap px-2.5 py-1.5 text-[11px] text-zinc-600 dark:text-zinc-400">
								<RelativeTime value={row.lasttriggered} />
							</td>
							<td class="whitespace-nowrap px-2.5 py-1.5 text-right font-mono text-[11px] tabular-nums text-zinc-600 dark:text-zinc-400">
								{row.timestriggered}
							</td>
						{/if}
						<td class="whitespace-nowrap px-2.5 py-1.5">
							<div class="flex items-center gap-1">
								{#if row.errors > 0}<FindingBadge severity="error" count={row.errors} compact />{/if}
								{#if row.warns > 0}<FindingBadge severity="warn" count={row.warns} compact />{/if}
								{#if row.infos > 0}<FindingBadge severity="info" count={row.infos} compact />{/if}
							</div>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</div>
