<script lang="ts">
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { AlertTriangle, ShieldAlert, X } from '@lucide/svelte';

	let req = $derived(bridge.pendingWrite);
	let bodyText = $derived(
		req?.body !== undefined ? JSON.stringify(req.body, null, 2) : null
	);
	let isDelete = $derived(req?.method === 'DELETE');
</script>

{#if req}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]"
		role="dialog"
		aria-modal="true"
		aria-labelledby="confirm-write-title"
	>
		<div class="w-full max-w-lg rounded-md border border-zinc-300 bg-white shadow-2xl dark:border-zinc-700 dark:bg-zinc-900">
			<div class="flex items-center justify-between border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800">
				<div class="flex items-center gap-2">
					{#if isDelete}
						<ShieldAlert class="h-4 w-4 text-red-500" />
					{:else}
						<AlertTriangle class="h-4 w-4 text-amber-500" />
					{/if}
					<h2 id="confirm-write-title" class="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
						{req.title ?? 'Confirm bridge write request'}
					</h2>
				</div>
				<button
					type="button"
					onclick={() => bridge.cancelPendingWrite()}
					aria-label="Close dialog"
					class="rounded p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
				>
					<X class="h-4 w-4" />
				</button>
			</div>

			<div class="space-y-3 p-4 text-xs">
				{#if req.description}
					<p class="text-zinc-600 dark:text-zinc-300">{req.description}</p>
				{/if}

				{#if bridge.source !== 'bridge'}
					<div class="rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-amber-800 dark:text-amber-200">
						Running in <strong>{bridge.source}</strong> mode — this change will only modify the in-memory snapshot.
					</div>
				{/if}

				<div class="space-y-1">
					<div class="text-[11px] font-medium uppercase tracking-wide text-zinc-500">
						Exact HTTP request
					</div>
					<div class="overflow-x-auto rounded border border-zinc-200 bg-zinc-50 p-2.5 font-mono text-[11px] dark:border-zinc-800 dark:bg-zinc-950">
						<div class="flex items-center gap-2">
							<span class="rounded px-1.5 py-0.5 text-[10px] font-bold {isDelete ? 'bg-red-500/20 text-red-700 dark:text-red-300' : 'bg-blue-500/20 text-blue-700 dark:text-blue-300'}">
								{req.method}
							</span>
							<span class="text-zinc-900 dark:text-zinc-100">
								http://{bridge.host || '<bridge-ip>'}/api/&lt;key&gt;{req.path.startsWith('/') ? req.path : `/${req.path}`}
							</span>
						</div>
						{#if bodyText !== null}
							<pre class="mt-2 border-t border-zinc-200 pt-2 text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">{bodyText}</pre>
						{/if}
					</div>
				</div>
			</div>

			<div class="flex items-center justify-end gap-2 border-t border-zinc-200 bg-zinc-50 px-4 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/80">
				<button
					type="button"
					onclick={() => bridge.cancelPendingWrite()}
					class="rounded border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
				>
					Cancel
				</button>
				<button
					type="button"
					onclick={() => bridge.confirmPendingWrite()}
					class="rounded px-3 py-1.5 text-xs font-semibold text-white {isDelete ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}"
				>
					{isDelete ? 'Confirm Delete' : 'Send Request'}
				</button>
			</div>
		</div>
	</div>
{/if}
