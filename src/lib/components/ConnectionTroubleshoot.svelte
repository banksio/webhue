<script lang="ts">
	import type { ConnectionProblem } from '#lib/hue/types.ts';
	import { AlertTriangle, RotateCcw, ShieldX, WifiOff } from '@lucide/svelte';

	interface Props {
		problem: ConnectionProblem;
		onRetry?: () => void;
	}
	let { problem, onRetry }: Props = $props();
</script>

<div class="rounded-md border border-red-500/40 bg-red-500/10 p-3.5 text-xs text-red-900 dark:text-red-200">
	<div class="flex items-start gap-2.5">
		{#if problem.kind === 'lna-unsupported'}
			<ShieldX class="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
		{:else if problem.kind === 'unreachable' || problem.kind === 'timeout'}
			<WifiOff class="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
		{:else}
			<AlertTriangle class="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
		{/if}
		<div class="min-w-0 space-y-2">
			<div>
				<div class="font-semibold">{problem.message}</div>
				{#if problem.detail}
					<p class="mt-0.5 text-red-800/90 dark:text-red-200/80">{problem.detail}</p>
				{/if}
			</div>

			{#if problem.kind === 'lna-denied-or-blocked'}
				<div class="space-y-1 rounded border border-red-500/30 bg-white/60 p-2.5 text-[11px] dark:bg-zinc-950/50">
					<div class="font-semibold">How to reset Local Network Access in Chrome / Edge:</div>
					<ol class="list-decimal space-y-0.5 pl-4">
						<li>Click the site settings icon (sliders/lock) to the left of the address bar.</li>
						<li>Find <strong>Local network access</strong> (or <strong>Insecure content / Private network</strong>) and set it to <strong>Allow</strong> or <strong>Ask</strong>.</li>
						<li>Reload the page and click <strong>Connect</strong> again.</li>
					</ol>
				</div>
			{:else if problem.kind === 'lna-unsupported'}
				<div class="space-y-1 rounded border border-red-500/30 bg-white/60 p-2.5 text-[11px] dark:bg-zinc-950/50">
					<div class="font-semibold">Supported alternatives:</div>
					<ul class="list-disc space-y-0.5 pl-4">
						<li>Open this page in <strong>Google Chrome</strong> or <strong>Microsoft Edge</strong>.</li>
						<li>Or run locally via <code class="rounded bg-zinc-200 px-1 dark:bg-zinc-800">bun run preview</code> on <code class="rounded bg-zinc-200 px-1 dark:bg-zinc-800">http://localhost</code>.</li>
						<li>Or click <strong>Try demo</strong> / <strong>Import JSON</strong> below to explore right away.</li>
					</ul>
				</div>
			{/if}

			{#if onRetry}
				<button
					type="button"
					onclick={onRetry}
					class="inline-flex items-center gap-1 rounded border border-red-600/40 bg-white px-2.5 py-1 text-[11px] font-medium text-red-800 hover:bg-red-50 dark:bg-zinc-900 dark:text-red-200 dark:hover:bg-red-950/40"
				>
					<RotateCcw class="h-3 w-3" />
					Try again
				</button>
			{/if}
		</div>
	</div>
</div>
