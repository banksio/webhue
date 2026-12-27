<script lang="ts">
	import { settings } from '#lib/stores/settings.svelte.ts';
	import { Monitor, Moon, Sun } from '@lucide/svelte';
</script>

<button
	type="button"
	onclick={() => settings.cycleTheme()}
	title="Theme: {settings.theme} (click to cycle)"
	aria-label="Toggle theme ({settings.theme})"
	class="inline-flex h-7 items-center gap-1 rounded border border-zinc-300 bg-white px-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
>
	{#if settings.theme === 'dark'}
		<Moon class="h-3.5 w-3.5" />
		<span class="hidden sm:inline">Dark</span>
	{:else if settings.theme === 'light'}
		<Sun class="h-3.5 w-3.5" />
		<span class="hidden sm:inline">Light</span>
	{:else}
		<Monitor class="h-3.5 w-3.5" />
		<span class="hidden sm:inline">System</span>
	{/if}
</button>
