<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { settings } from '#lib/stores/settings.svelte.ts';
	import TopBar from '#lib/components/TopBar.svelte';
	import ResourceTree from '#lib/components/ResourceTree.svelte';
	import ConfirmWriteDialog from '#lib/components/ConfirmWriteDialog.svelte';
	import { CheckCircle2, XCircle } from '@lucide/svelte';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<div class="flex h-screen flex-col overflow-hidden bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
	<TopBar />

	<div class="relative flex min-h-0 flex-1 overflow-hidden">
		{#if bridge.state}
			<div
				class="absolute inset-y-0 left-0 z-30 h-full transition-transform md:static md:translate-x-0 {settings.sidebarOpen
					? 'translate-x-0'
					: '-translate-x-full'}"
			>
				<ResourceTree />
			</div>
			{#if settings.sidebarOpen}
				<button
					type="button"
					aria-label="Close sidebar"
					onclick={() => (settings.sidebarOpen = false)}
					class="fixed inset-0 z-20 bg-black/30 md:hidden"
				></button>
			{/if}
		{/if}

		<main class="min-w-0 flex-1 overflow-y-auto">
			{@render children()}
		</main>
	</div>
</div>

<ConfirmWriteDialog />

{#if bridge.writeToast}
	<div
		class="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium shadow-lg {bridge.writeToast.kind === 'success'
			? 'border-emerald-500/40 bg-emerald-950 text-emerald-100'
			: 'border-red-500/40 bg-red-950 text-red-100'}"
	>
		{#if bridge.writeToast.kind === 'success'}
			<CheckCircle2 class="h-4 w-4 shrink-0 text-emerald-400" />
		{:else}
			<XCircle class="h-4 w-4 shrink-0 text-red-400" />
		{/if}
		<span>{bridge.writeToast.message}</span>
	</div>
{/if}
