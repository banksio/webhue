<script lang="ts">
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { ExternalLink, Info, X } from '@lucide/svelte';

	interface Props {
		allowDismiss?: boolean;
	}
	let { allowDismiss = true }: Props = $props();
</script>

{#if bridge.behaviors && !bridge.behaviors.available && (!allowDismiss || !bridge.v2Dismissed)}
	<div class="flex items-start justify-between gap-3 rounded border border-zinc-300 bg-zinc-100/80 px-3 py-2 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900/70 dark:text-zinc-300">
		<div class="flex items-start gap-2">
			<Info class="mt-0.5 h-3.5 w-3.5 shrink-0 text-pink-500" />
			<div class="space-y-1">
				<div class="font-semibold text-zinc-900 dark:text-zinc-100">
					Hue app automations (v2) unavailable
				</div>
				<p class="leading-relaxed text-zinc-600 dark:text-zinc-400">
					{bridge.behaviors.problem.message}
					{#if bridge.host && bridge.source === 'bridge'}
						<a
							href="https://{bridge.host}"
							target="_blank"
							rel="noreferrer"
							class="ml-1 inline-flex items-center gap-0.5 font-medium text-blue-600 hover:underline dark:text-blue-400"
						>
							Open https://{bridge.host}
							<ExternalLink class="h-3 w-3" />
						</a>
						to trust the bridge's self-signed certificate, then refresh.
					{/if}
				</p>
			</div>
		</div>
		{#if allowDismiss}
			<button
				type="button"
				onclick={() => (bridge.v2Dismissed = true)}
				aria-label="Dismiss notice"
				class="rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
			>
				<X class="h-3.5 w-3.5" />
			</button>
		{/if}
	</div>
{/if}
