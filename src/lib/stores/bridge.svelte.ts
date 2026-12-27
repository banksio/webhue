import {
	HueApiError,
	HueClient,
	HueConnectionError,
	normalizeBridgeHost,
	redactBridgeState
} from '#lib/hue/client.ts';
import { fetchBehaviors } from '#lib/hue/v2.ts';
import type {
	BridgeState,
	Capabilities,
	ConnectionProblem,
	HueResult,
	ResourceType,
	V2BehaviorsResult
} from '#lib/hue/types.ts';
import { buildIndex, type BridgeIndex } from '#lib/analysis/index.ts';
import { runChecks, type Finding } from '#lib/analysis/lint.ts';
import demoStateRaw from '#lib/demo/demo-state.json';
import demoCapsRaw from '#lib/demo/demo-capabilities.json';
import { settings } from './settings.svelte.ts';

export type DataSource = 'bridge' | 'demo' | 'import' | null;

const CONN_STORAGE_KEY = 'webhue:connection';

interface SavedConnection {
	host: string;
	key: string;
}

export interface PendingWriteRequest {
	method: 'PUT' | 'POST' | 'DELETE';
	path: string;
	body?: unknown;
	title?: string;
	description?: string;
	resolve: (ok: boolean) => void;
}

export interface SceneLoadProgress {
	done: number;
	total: number;
	active: boolean;
}

const DEMO_V2_BEHAVIORS: V2BehaviorsResult = {
	available: false,
	problem: {
		kind: 'cert-or-cors',
		message:
			'Demo mode does not connect to a real bridge. On a live bridge, WebHue tries GET https://<ip>/clip/v2/resource/behavior_instance (best-effort) — if the self-signed certificate is not trusted or CORS blocks it, this note appears instead.'
	}
};

class BridgeStore {
	host = $state<string>('');
	key = $state<string>('');
	source = $state<DataSource>(null);
	state = $state<BridgeState | null>(null);
	capabilities = $state<Capabilities | undefined>(undefined);
	behaviors = $state<V2BehaviorsResult | null>(null);
	v2Dismissed = $state<boolean>(false);

	loading = $state<boolean>(false);
	loadingMessage = $state<string>('');
	sceneProgress = $state<SceneLoadProgress>({ done: 0, total: 0, active: false });
	lastRefreshedAt = $state<Date | null>(null);

	error = $state<string | null>(null);
	connectionProblem = $state<ConnectionProblem | null>(null);

	pairing = $state<boolean>(false);
	pairAttempt = $state<number>(0);

	pendingWrite = $state<PendingWriteRequest | null>(null);
	writeToast = $state<{ kind: 'success' | 'error'; message: string } | null>(null);

	private client: HueClient | null = null;
	private pairAbort: AbortController | null = null;
	private refreshTimer: ReturnType<typeof setInterval> | null = null;

	index = $derived<BridgeIndex | null>(
		this.state ? buildIndex(this.state, this.capabilities, this.behaviors ?? undefined) : null
	);

	findings = $derived<Finding[]>(this.index ? runChecks(this.index) : []);

	findingCountsByRef = $derived.by(() => {
		const map: Record<string, { error: number; warn: number; info: number }> = {};
		for (const f of this.findings) {
			for (const ref of f.refs) {
				const entry = (map[ref] ??= { error: 0, warn: 0, info: 0 });
				entry[f.severity]++;
			}
		}
		return map;
	});

	savedConnection = $derived<SavedConnection | null>(
		this.host && this.key ? { host: this.host, key: this.key } : null
	);

	constructor() {
		if (typeof window !== 'undefined') {
			this.restoreSavedConnection();
		}
	}

	private restoreSavedConnection(): void {
		try {
			const raw = localStorage.getItem(CONN_STORAGE_KEY);
			if (!raw) return;
			const parsed = JSON.parse(raw) as Partial<SavedConnection>;
			if (parsed.host && parsed.key) {
				this.host = parsed.host;
				this.key = parsed.key;
				this.client = new HueClient({ host: parsed.host, key: parsed.key });
			}
		} catch {
			// Ignore malformed storage
		}
	}

	private persistConnection(host: string, key: string): void {
		if (typeof window === 'undefined') return;
		try {
			localStorage.setItem(CONN_STORAGE_KEY, JSON.stringify({ host, key }));
		} catch {
			// Ignore quota errors
		}
	}

	forgetBridge(): void {
		this.cancelPair();
		this.stopAutoRefresh();
		if (typeof window !== 'undefined') {
			localStorage.removeItem(CONN_STORAGE_KEY);
		}
		this.host = '';
		this.key = '';
		this.client = null;
		this.state = null;
		this.capabilities = undefined;
		this.behaviors = null;
		this.source = null;
		this.error = null;
		this.connectionProblem = null;
		this.lastRefreshedAt = null;
		settings.writesEnabled = false;
	}

	disconnectView(): void {
		this.stopAutoRefresh();
		this.state = null;
		this.capabilities = undefined;
		this.behaviors = null;
		this.source = null;
		this.error = null;
		this.connectionProblem = null;
		settings.writesEnabled = false;
	}

	private handleError(err: unknown): void {
		if (err instanceof HueConnectionError) {
			this.connectionProblem = err.problem;
			this.error = err.message;
		} else if (err instanceof HueApiError) {
			this.connectionProblem = null;
			this.error = err.message;
		} else if (err instanceof DOMException && err.name === 'AbortError') {
			// User cancelled
		} else {
			this.connectionProblem = null;
			this.error = err instanceof Error ? err.message : String(err);
		}
	}

	async connect(rawHost: string, apiKey?: string): Promise<boolean> {
		const host = normalizeBridgeHost(rawHost);
		if (!host) {
			this.error = 'Please enter your Hue bridge IP address or hostname.';
			return false;
		}
		const key = (apiKey ?? this.key).trim();
		if (!key) {
			this.error = 'No API key provided. Use Pair with bridge to press the link button.';
			return false;
		}

		this.loading = true;
		this.loadingMessage = `Connecting to ${host}…`;
		this.error = null;
		this.connectionProblem = null;
		this.v2Dismissed = false;

		const client = new HueClient({ host, key });
		try {
			const full = await client.fullState();
			this.client = client;
			this.host = host;
			this.key = key;
			this.source = 'bridge';
			this.state = full;
			this.lastRefreshedAt = new Date();
			this.persistConnection(host, key);

			// Load capabilities, scene details, and best-effort v2 behaviors in background
			void this.loadExtras(client, full);
			return true;
		} catch (err) {
			this.handleError(err);
			return false;
		} finally {
			this.loading = false;
			this.loadingMessage = '';
		}
	}

	private async loadExtras(client: HueClient, full: BridgeState): Promise<void> {
		// Capabilities
		client
			.capabilities()
			.then((caps) => {
				if (this.client === client) this.capabilities = caps;
			})
			.catch(() => {
				// Non-fatal
			});

		// Best-effort v2 behavior_instance + behavior_script
		if (client.key) {
			fetchBehaviors(client.host, client.key).then((res) => {
				if (this.client === client) this.behaviors = res;
			});
		}

		// Scene lightstates (concurrency 3 with progress)
		const sceneIds = Object.keys(full.scenes ?? {});
		if (sceneIds.length > 0) {
			this.sceneProgress = { done: 0, total: sceneIds.length, active: true };
			const details = await client.sceneDetails(sceneIds, (done, total, id, scene) => {
				if (this.client !== client) return;
				this.sceneProgress = { done, total, active: done < total };
				if (scene && this.state?.scenes[id]) {
					this.state.scenes[id] = { ...this.state.scenes[id], ...scene };
				}
			});
			if (this.client === client) {
				// Trigger reactivity once complete with merged details
				const nextScenes = { ...this.state?.scenes };
				for (const [id, scene] of Object.entries(details)) {
					nextScenes[id] = { ...nextScenes[id], ...scene };
				}
				if (this.state) {
					this.state = { ...this.state, scenes: nextScenes };
				}
				this.sceneProgress = { done: sceneIds.length, total: sceneIds.length, active: false };
			}
		} else {
			this.sceneProgress = { done: 0, total: 0, active: false };
		}
	}

	async pair(rawHost: string): Promise<boolean> {
		const host = normalizeBridgeHost(rawHost);
		if (!host) {
			this.error = 'Please enter your Hue bridge IP address first.';
			return false;
		}
		this.cancelPair();
		const abort = new AbortController();
		this.pairAbort = abort;
		this.pairing = true;
		this.pairAttempt = 0;
		this.error = null;
		this.connectionProblem = null;

		const client = new HueClient({ host });
		try {
			const newKey = await client.pair('webhue#browser', {
				signal: abort.signal,
				onAttempt: (n) => {
					this.pairAttempt = n;
				}
			});
			this.pairing = false;
			this.pairAbort = null;
			return await this.connect(host, newKey);
		} catch (err) {
			this.handleError(err);
			return false;
		} finally {
			this.pairing = false;
			this.pairAbort = null;
		}
	}

	cancelPair(): void {
		if (this.pairAbort) {
			this.pairAbort.abort();
			this.pairAbort = null;
		}
		this.pairing = false;
	}

	async refresh(): Promise<void> {
		if (this.source !== 'bridge' || !this.client || !this.key) return;
		this.loading = true;
		this.loadingMessage = 'Refreshing bridge state…';
		this.error = null;
		try {
			const full = await this.client.fullState();
			// Preserve previously loaded scene lightstates if still present until re-fetched
			const prevScenes = this.state?.scenes ?? {};
			for (const [id, scene] of Object.entries(full.scenes ?? {})) {
				if (prevScenes[id]?.lightstates && !scene.lightstates) {
					full.scenes[id] = { ...scene, lightstates: prevScenes[id].lightstates };
				}
			}
			this.state = full;
			this.lastRefreshedAt = new Date();
			void this.loadExtras(this.client, full);
		} catch (err) {
			this.handleError(err);
		} finally {
			this.loading = false;
			this.loadingMessage = '';
		}
	}

	syncAutoRefresh(): void {
		this.stopAutoRefresh();
		if (settings.autoRefresh && this.source === 'bridge') {
			this.refreshTimer = setInterval(() => {
				if (!this.loading) void this.refresh();
			}, 10_000);
		}
	}

	stopAutoRefresh(): void {
		if (this.refreshTimer) {
			clearInterval(this.refreshTimer);
			this.refreshTimer = null;
		}
	}

	loadDemo(): void {
		this.cancelPair();
		this.stopAutoRefresh();
		this.error = null;
		this.connectionProblem = null;
		this.source = 'demo';
		this.state = JSON.parse(JSON.stringify(demoStateRaw)) as BridgeState;
		this.capabilities = JSON.parse(JSON.stringify(demoCapsRaw)) as Capabilities;
		this.behaviors = DEMO_V2_BEHAVIORS;
		this.v2Dismissed = false;
		this.lastRefreshedAt = new Date('2026-12-27T01:10:00Z');
		this.sceneProgress = { done: 0, total: 0, active: false };
	}

	importJson(text: string): { ok: boolean; error?: string } {
		try {
			const parsed = JSON.parse(text) as Record<string, unknown>;
			if (!parsed || typeof parsed !== 'object') {
				return { ok: false, error: 'JSON root must be an object.' };
			}
			const hasHueKeys = 'lights' in parsed || 'rules' in parsed || 'config' in parsed || 'groups' in parsed;
			if (!hasHueKeys) {
				return { ok: false, error: 'JSON does not look like a Hue v1 bridge state dump (missing lights/groups/rules/config).' };
			}
			const imported: BridgeState = {
				lights: (parsed.lights as BridgeState['lights']) ?? {},
				groups: (parsed.groups as BridgeState['groups']) ?? {},
				config: (parsed.config as BridgeState['config']) ?? { name: 'Imported Bridge' },
				schedules: (parsed.schedules as BridgeState['schedules']) ?? {},
				scenes: (parsed.scenes as BridgeState['scenes']) ?? {},
				rules: (parsed.rules as BridgeState['rules']) ?? {},
				sensors: (parsed.sensors as BridgeState['sensors']) ?? {},
				resourcelinks: (parsed.resourcelinks as BridgeState['resourcelinks']) ?? {},
				...parsed
			} as BridgeState;
			this.cancelPair();
			this.stopAutoRefresh();
			this.error = null;
			this.connectionProblem = null;
			this.source = 'import';
			this.state = imported;
			this.capabilities = undefined;
			this.behaviors = {
				available: false,
				problem: {
					kind: 'unavailable',
					message: 'Imported JSON snapshots only contain Hue v1 state; v2 Hue app automations require a live bridge connection.'
				}
			};
			this.v2Dismissed = false;
			this.lastRefreshedAt = new Date();
			return { ok: true };
		} catch (err) {
			return { ok: false, error: err instanceof Error ? err.message : 'Invalid JSON file.' };
		}
	}

	exportJson(): string | null {
		if (!this.state) return null;
		const redacted = redactBridgeState(this.state);
		return JSON.stringify(redacted, null, 2);
	}

	/**
	 * Opens the ConfirmWriteDialog. Only executes the write if writes are enabled
	 * and the user explicitly confirms in the modal.
	 */
	requestWrite(opts: {
		method: 'PUT' | 'POST' | 'DELETE';
		path: string;
		body?: unknown;
		title?: string;
		description?: string;
	}): Promise<boolean> {
		if (!settings.writesEnabled) {
			this.showToast('error', 'Enable writes in the top bar before making changes.');
			return Promise.resolve(false);
		}
		return new Promise((resolve) => {
			this.pendingWrite = {
				...opts,
				resolve
			};
		});
	}

	async confirmPendingWrite(): Promise<void> {
		const req = this.pendingWrite;
		if (!req) return;
		this.pendingWrite = null;

		try {
			await this.executeWrite(req.method, req.path, req.body);
			this.showToast('success', `${req.method} ${req.path} succeeded`);
			req.resolve(true);
		} catch (err) {
			const msg = err instanceof Error ? err.message : String(err);
			this.showToast('error', `${req.method} ${req.path} failed: ${msg}`);
			req.resolve(false);
		}
	}

	cancelPendingWrite(): void {
		const req = this.pendingWrite;
		if (!req) return;
		this.pendingWrite = null;
		req.resolve(false);
	}

	async executeWrite(
		method: 'PUT' | 'POST' | 'DELETE',
		path: string,
		body?: unknown
	): Promise<HueResult[]> {
		if (!settings.writesEnabled) {
			throw new Error('Writes are disabled.');
		}
		if (this.source === 'bridge' && this.client) {
			this.client.writesEnabled = true;
			try {
				const res = await this.client.write(method, path, body);
				await this.refresh();
				return res;
			} finally {
				this.client.writesEnabled = false;
			}
		}

		// Local simulation for demo / imported snapshots so users can test workflows safely
		if (this.state) {
			const clean = path.replace(/^\/+/, '');
			const [type, id] = clean.split('/');
			const bucket = this.state[type as ResourceType] as Record<string, Record<string, unknown>> | undefined;
			if (bucket && id && bucket[id]) {
				if (method === 'DELETE') {
					const nextBucket = { ...bucket };
					delete nextBucket[id];
					this.state = { ...this.state, [type]: nextBucket };
					return [{ success: { [`/${clean}`]: 'deleted' } }];
				}
				if (method === 'PUT' && body && typeof body === 'object') {
					const updated = { ...bucket[id], ...(body as Record<string, unknown>) };
					this.state = { ...this.state, [type]: { ...bucket, [id]: updated } };
					return [{ success: { [`/${clean}`]: body } }];
				}
			}
		}
		return [{ success: { simulated: true, method, path } }];
	}

	async rawGet(path: string): Promise<unknown> {
		if (this.source === 'bridge' && this.client) {
			return this.client.get(path);
		}
		// Local lookup for demo/import
		if (!this.state) throw new Error('No bridge state loaded.');
		const clean = path.replace(/^\/+/, '');
		if (!clean) return redactBridgeState(this.state);
		const parts = clean.split('/');
		let curr: unknown = this.state;
		for (const p of parts) {
			if (curr && typeof curr === 'object' && p in (curr as Record<string, unknown>)) {
				curr = (curr as Record<string, unknown>)[p];
			} else {
				throw new Error(`Not found in ${this.source} snapshot: /${clean}`);
			}
		}
		return curr;
	}

	showToast(kind: 'success' | 'error', message: string): void {
		this.writeToast = { kind, message };
		setTimeout(() => {
			if (this.writeToast?.message === message) {
				this.writeToast = null;
			}
		}, 4000);
	}
}

export const bridge = new BridgeStore();
