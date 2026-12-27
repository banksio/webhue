<script lang="ts">
	import { onMount } from 'svelte';
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { discoverBridges, type DiscoveredBridge } from '#lib/hue/discovery.ts';
	import { isLikelySupported, lnaPermissionState, type LnaPermissionState } from '#lib/hue/lna.ts';
	import ConnectionTroubleshoot from './ConnectionTroubleshoot.svelte';
	import {
		AlertCircle,
		CheckCircle2,
		FolderOpen,
		Loader2,
		Play,
		Radio,
		Search,
		ShieldAlert,
		Trash2
	} from '@lucide/svelte';

	let hostInput = $state(bridge.host || '');
	let keyInput = $state(bridge.key || '');
	let showManualKey = $state(false);
	let discovering = $state(false);
	let discovered = $state<DiscoveredBridge[]>([]);
	let discoveryError = $state<string | null>(null);
	let importError = $state<string | null>(null);
	let lnaState = $state<LnaPermissionState>('unknown');
	let support = $state(isLikelySupported());
	let fileInput = $state<HTMLInputElement | null>(null);

	onMount(async () => {
		support = isLikelySupported();
		lnaState = await lnaPermissionState();
		if (bridge.host && !hostInput) hostInput = bridge.host;
		if (bridge.key && !keyInput) keyInput = bridge.key;
	});

	async function runDiscovery() {
		discovering = true;
		discoveryError = null;
		const res = await discoverBridges();
		discovered = res.bridges;
		discoveryError = res.error ?? (res.bridges.length === 0 ? 'No bridges returned by discovery. Enter your bridge IP manually.' : null);
		if (res.bridges.length === 1 && !hostInput) {
			hostInput = res.bridges[0].internalipaddress;
		}
		discovering = false;
	}

	async function connectSaved() {
		await bridge.connect(hostInput || bridge.host, keyInput || bridge.key);
		lnaState = await lnaPermissionState();
	}

	async function startPairing() {
		await bridge.pair(hostInput);
		lnaState = await lnaPermissionState();
	}

	function handleImportFile(event: Event) {
		importError = null;
		const target = event.currentTarget as HTMLInputElement;
		const file = target.files?.[0];
		if (!file) return;
		const reader = new FileReader();
		reader.onload = () => {
			const res = bridge.importJson(String(reader.result ?? ''));
			if (!res.ok) importError = res.error ?? 'Import failed.';
		};
		reader.readAsText(file);
		target.value = '';
	}
</script>

<div class="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-8">
	<div class="space-y-1.5">
		<div class="flex items-center gap-2">
			<span class="flex h-7 w-7 items-center justify-center rounded bg-amber-500 text-sm font-bold text-zinc-950">H</span>
			<h1 class="text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
				WebHue
			</h1>
		</div>
		<p class="text-sm text-zinc-600 dark:text-zinc-400">
			Static Philips Hue bridge explorer and rule debugger. Connects directly from your browser in read-only mode to trace rogue lights, inspect rule graphs, and run health checks.
		</p>
	</div>

	<!-- Browser / LNA status banner -->
	{#if !support.likelySupported}
		<div class="flex items-start gap-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
			<ShieldAlert class="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
			<div class="space-y-1">
				<div class="font-semibold">Live bridge connection unavailable in {support.browserName}</div>
				<p>{support.reason}</p>
			</div>
		</div>
	{:else if lnaState === 'denied'}
		<div class="flex items-start gap-2.5 rounded-md border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-900 dark:text-red-200">
			<AlertCircle class="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
			<div class="space-y-1">
				<div class="font-semibold">Local Network Access permission is denied</div>
				<p>Reset it in browser site settings (click the icon beside the URL bar → Local network access → Allow/Ask), reload, and reconnect.</p>
			</div>
		</div>
	{:else if lnaState === 'granted'}
		<div class="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
			<CheckCircle2 class="h-3.5 w-3.5 shrink-0" />
			Local Network Access permission granted ({support.browserName}).
		</div>
	{/if}

	<!-- Quick start actions: Demo / Import -->
	<div class="grid gap-3 sm:grid-cols-2">
		<button
			type="button"
			onclick={() => bridge.loadDemo()}
			class="flex items-center gap-3 rounded-md border border-amber-500/40 bg-amber-500/10 p-3.5 text-left transition hover:bg-amber-500/20"
		>
			<div class="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-amber-500 text-zinc-950">
				<Play class="h-4 w-4" />
			</div>
			<div>
				<div class="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Try demo bridge</div>
				<div class="text-xs text-zinc-600 dark:text-zinc-400">15 lights, rogue rules, loop &amp; conflicts</div>
			</div>
		</button>

		<button
			type="button"
			onclick={() => fileInput?.click()}
			class="flex items-center gap-3 rounded-md border border-zinc-300 bg-white p-3.5 text-left transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
		>
			<div class="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
				<FolderOpen class="h-4 w-4" />
			</div>
			<div>
				<div class="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Import JSON dump</div>
				<div class="text-xs text-zinc-600 dark:text-zinc-400">Inspect an exported v1 bridge state</div>
			</div>
		</button>
		<input
			bind:this={fileInput}
			type="file"
			accept="application/json,.json"
			onchange={handleImportFile}
			class="hidden"
		/>
	</div>

	{#if importError}
		<div class="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
			{importError}
		</div>
	{/if}

	<!-- Live Bridge Connect Card -->
	<div class="rounded-md border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/70">
		<div class="mb-3 flex items-center justify-between">
			<h2 class="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Connect to local Hue bridge</h2>
			<span class="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
				Chrome / Edge LNA
			</span>
		</div>

		<div class="space-y-3 text-xs">
			<div class="space-y-1">
				<label for="bridge-ip" class="font-medium text-zinc-700 dark:text-zinc-300">Bridge IP address</label>
				<div class="flex gap-2">
					<input
						id="bridge-ip"
						type="text"
						bind:value={hostInput}
						placeholder="e.g. 192.168.1.42"
						class="h-8 flex-1 rounded border border-zinc-300 bg-white px-2.5 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
					/>
					<button
						type="button"
						onclick={runDiscovery}
						disabled={discovering}
						class="inline-flex h-8 items-center gap-1.5 rounded border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
					>
						{#if discovering}
							<Loader2 class="h-3.5 w-3.5 animate-spin" />
						{:else}
							<Search class="h-3.5 w-3.5" />
						{/if}
						Discover
					</button>
				</div>
			</div>

			{#if discovered.length > 0}
				<div class="flex flex-wrap gap-1.5">
					{#each discovered as b}
						<button
							type="button"
							onclick={() => (hostInput = b.internalipaddress)}
							class="inline-flex items-center gap-1.5 rounded border border-blue-500/40 bg-blue-500/10 px-2 py-1 font-mono text-[11px] text-blue-700 hover:bg-blue-500/20 dark:text-blue-300"
						>
							<Radio class="h-3 w-3" />
							{b.internalipaddress}
							<span class="text-[10px] opacity-70">({b.id.slice(-6)})</span>
						</button>
					{/each}
				</div>
			{/if}
			{#if discoveryError}
				<p class="text-[11px] text-zinc-500">{discoveryError}</p>
			{/if}

			{#if showManualKey || bridge.key}
				<div class="space-y-1">
					<div class="flex items-center justify-between">
						<label for="bridge-key" class="font-medium text-zinc-700 dark:text-zinc-300">
							API key <span class="font-normal text-zinc-400">(stored in localStorage only)</span>
						</label>
						{#if bridge.savedConnection}
							<button
								type="button"
								onclick={() => {
									bridge.forgetBridge();
									hostInput = '';
									keyInput = '';
								}}
								class="inline-flex items-center gap-1 text-[11px] text-red-600 hover:underline dark:text-red-400"
							>
								<Trash2 class="h-3 w-3" />
								Forget bridge
							</button>
						{/if}
					</div>
					<input
						id="bridge-key"
						type="password"
						bind:value={keyInput}
						placeholder="Paste existing key or use Pair below"
						class="h-8 w-full rounded border border-zinc-300 bg-white px-2.5 font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
					/>
				</div>
			{/if}

			<div class="flex flex-wrap items-center gap-2 pt-1">
				{#if keyInput.trim()}
					<button
						type="button"
						onclick={connectSaved}
						disabled={bridge.loading || bridge.pairing}
						class="inline-flex h-8 items-center gap-1.5 rounded bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
					>
						{#if bridge.loading}
							<Loader2 class="h-3.5 w-3.5 animate-spin" />
							Connecting…
						{:else}
							Connect
						{/if}
					</button>
				{/if}

				{#if bridge.pairing}
					<div class="flex items-center gap-2 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-800 dark:text-amber-200">
						<Loader2 class="h-3.5 w-3.5 animate-spin" />
						<span>Press the link button on your bridge now… (attempt {bridge.pairAttempt}/30)</span>
						<button
							type="button"
							onclick={() => bridge.cancelPair()}
							class="ml-1 font-semibold underline"
						>
							Cancel
						</button>
					</div>
				{:else}
					<button
						type="button"
						onclick={startPairing}
						disabled={bridge.loading || !hostInput.trim()}
						class="inline-flex h-8 items-center gap-1.5 rounded {keyInput.trim()
							? 'border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
							: 'bg-blue-600 text-white hover:bg-blue-700'} px-3.5 text-xs font-semibold disabled:opacity-50"
					>
						Pair with bridge
					</button>
				{/if}

				{#if !showManualKey && !bridge.key}
					<button
						type="button"
						onclick={() => (showManualKey = true)}
						class="ml-auto text-[11px] text-zinc-500 hover:text-zinc-800 hover:underline dark:hover:text-zinc-200"
					>
						Already have an API key?
					</button>
				{/if}
			</div>

			{#if bridge.connectionProblem}
				<ConnectionTroubleshoot
					problem={bridge.connectionProblem}
					onRetry={() => (keyInput.trim() ? connectSaved() : startPairing())}
				/>
			{:else if bridge.error}
				<div class="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
					{bridge.error}
				</div>
			{/if}

			<p class="border-t border-zinc-200 pt-2.5 text-[11px] leading-relaxed text-zinc-500 dark:border-zinc-800">
				Clicking Connect/Pair triggers your browser's Local Network Access prompt so this HTTPS page can reach <code class="font-mono">http://&lt;ip&gt;/api</code>. Your API key is stored only in your browser's <code class="font-mono">localStorage</code> and JSON exports always redact whitelist keys to <code class="font-mono">app-1</code>, <code class="font-mono">app-2</code>…
			</p>
		</div>
	</div>
</div>
