<script lang="ts">
	import { Check, Copy } from '@lucide/svelte';

	interface Props {
		data: unknown;
		title?: string;
		defaultOpen?: boolean;
	}
	let { data, title = 'Raw JSON', defaultOpen = false }: Props = $props();

	let open = $state(false);
	let copied = $state(false);

	$effect(() => {
		if (defaultOpen) open = true;
	});

	let formatted = $derived(JSON.stringify(data, null, 2) ?? '');

	async function copy() {
		try {
			await navigator.clipboard.writeText(formatted);
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch {
			// Ignore clipboard failures
		}
	}
</script>

<div class="rounded border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
	<div class="flex items-center justify-between border-b border-zinc-200/80 px-3 py-1.5 dark:border-zinc-800">
		<button
			type="button"
			onclick={() => (open = !open)}
			class="flex items-center gap-2 text-xs font-semibold text-zinc-700 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white"
		>
			<span class="inline-block w-3 text-zinc-400">{open ? '▾' : '▸'}</span>
			<span>{title}</span>
			<span class="font-normal text-zinc-400">({formatted.length.toLocaleString()} chars)</span>
		</button>
		<button
			type="button"
			onclick={copy}
			class="inline-flex items-center gap-1 rounded border border-zinc-300 px-2 py-0.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
		>
			{#if copied}
				<Check class="h-3 w-3 text-emerald-500" />
				Copied
			{:else}
				<Copy class="h-3 w-3" />
				Copy
			{/if}
		</button>
	</div>
	{#if open}
		<pre class="max-h-[420px] overflow-auto p-3 font-mono text-[11px] leading-relaxed text-zinc-800 dark:text-zinc-200">{formatted}</pre>
	{/if}
</div>
