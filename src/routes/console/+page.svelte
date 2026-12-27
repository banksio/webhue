<script lang="ts">
	import { bridge } from '#lib/stores/bridge.svelte.ts';
	import { settings } from '#lib/stores/settings.svelte.ts';
	import JsonView from '#lib/components/JsonView.svelte';
	import { Lock, Send, Terminal } from '@lucide/svelte';

	let method = $state<'GET' | 'PUT' | 'POST' | 'DELETE'>('GET');
	let path = $state('/rules');
	let bodyText = $state('{\n  \n}');
	let running = $state(false);
	let response = $state<unknown>(null);
	let error = $state<string | null>(null);

	let isWrite = $derived(method !== 'GET');

	async function execute() {
		error = null;
		response = null;
		const cleanPath = path.startsWith('/') ? path : `/${path}`;

		if (method === 'GET') {
			running = true;
			try {
				response = await bridge.rawGet(cleanPath);
			} catch (err) {
				error = err instanceof Error ? err.message : String(err);
			} finally {
				running = false;
			}
			return;
		}

		if (!settings.writesEnabled) {
			error = 'Enable writes in the top bar before sending PUT/POST/DELETE requests.';
			return;
		}

		let parsedBody: unknown = undefined;
		if (method !== 'DELETE' && bodyText.trim()) {
			try {
				parsedBody = JSON.parse(bodyText);
			} catch (err) {
				error = `Invalid JSON body: ${err instanceof Error ? err.message : String(err)}`;
				return;
			}
		}

		const ok = await bridge.requestWrite({
			method,
			path: cleanPath,
			body: parsedBody,
			title: `Raw console ${method} ${cleanPath}`,
			description: 'Verify the exact HTTP request before sending it to the bridge.'
		});
		if (ok) {
			response = { status: 'Confirmed and executed', method, path: cleanPath };
		}
	}
</script>

<div class="mx-auto max-w-4xl space-y-4 p-4">
	<div>
		<h1 class="flex items-center gap-2 text-base font-bold text-zinc-900 dark:text-zinc-100">
			<Terminal class="h-4 w-4 text-zinc-500" />
			Raw request console
		</h1>
		<p class="text-xs text-zinc-500">
			<code class="font-mono">GET</code> requests run directly. <code class="font-mono">PUT</code>, <code class="font-mono">POST</code>, and <code class="font-mono">DELETE</code> require writes enabled and explicit confirmation.
		</p>
	</div>

	{#if !bridge.state}
		<div class="rounded border border-zinc-200 bg-white p-6 text-center text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
			<p class="mb-3 text-zinc-600 dark:text-zinc-400">Connect to a Hue bridge or load the demo to use the console.</p>
			<div class="flex justify-center gap-2">
				<button type="button" onclick={() => bridge.loadDemo()} class="rounded bg-amber-500 px-3 py-1.5 font-semibold text-zinc-950">Try demo</button>
				<a href="#/" class="rounded border border-zinc-300 px-3 py-1.5 font-medium dark:border-zinc-700">Connect bridge</a>
			</div>
		</div>
	{:else}
		<div class="space-y-3 rounded border border-zinc-200 bg-white p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-900/60">
			<div class="flex flex-wrap items-center gap-2">
				<select
					bind:value={method}
					aria-label="HTTP method"
					class="h-8 rounded border border-zinc-300 bg-white px-2 font-mono text-xs font-bold dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
				>
					<option value="GET">GET</option>
					<option value="PUT">PUT</option>
					<option value="POST">POST</option>
					<option value="DELETE">DELETE</option>
				</select>
				<div class="flex h-8 min-w-[200px] flex-1 items-center rounded border border-zinc-300 bg-white px-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950">
					<span class="select-none text-zinc-400">/api/&lt;key&gt;</span>
					<input
						type="text"
						bind:value={path}
						placeholder="/rules/1"
						class="w-full bg-transparent pl-0.5 text-zinc-900 focus:outline-none dark:text-zinc-100"
					/>
				</div>
				<button
					type="button"
					onclick={execute}
					disabled={running || (isWrite && !settings.writesEnabled)}
					class="inline-flex h-8 items-center gap-1.5 rounded px-3.5 text-xs font-semibold text-white disabled:opacity-45 {isWrite
						? 'bg-red-600 hover:bg-red-700'
						: 'bg-blue-600 hover:bg-blue-700'}"
				>
					{#if isWrite && !settings.writesEnabled}
						<Lock class="h-3.5 w-3.5" />
					{:else}
						<Send class="h-3.5 w-3.5" />
					{/if}
					Send
				</button>
			</div>

			{#if isWrite && !settings.writesEnabled}
				<div class="rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200">
					Write requests are locked. Toggle <strong>Read-only → Writes ON</strong> in the top bar to unlock guarded writes.
				</div>
			{/if}

			{#if method === 'PUT' || method === 'POST'}
				<div>
					<label for="console-body" class="mb-1 block text-[11px] font-medium text-zinc-500">JSON body</label>
					<textarea
						id="console-body"
						bind:value={bodyText}
						rows="6"
						class="w-full rounded border border-zinc-300 bg-zinc-50 p-2.5 font-mono text-[11px] text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
					></textarea>
				</div>
			{/if}

			<div class="flex flex-wrap gap-1.5 text-[10px]">
				<span class="text-zinc-500">Quick GET:</span>
				{#each ['/config', '/capabilities', '/rules', '/schedules', '/sensors', '/lights', '/groups'] as preset}
					<button
						type="button"
						onclick={() => {
							method = 'GET';
							path = preset;
						}}
						class="rounded border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 font-mono text-zinc-700 hover:border-blue-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
					>
						{preset}
					</button>
				{/each}
			</div>
		</div>

		{#if error}
			<div class="rounded border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono text-xs text-red-700 dark:text-red-300">
				{error}
			</div>
		{/if}

		{#if response !== null}
			<JsonView data={response} title="Response" defaultOpen={true} />
		{/if}
	{/if}
</div>
