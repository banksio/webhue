import type {
	BridgeState,
	Capabilities,
	ConnectionProblem,
	HueErrorDetail,
	HueResult,
	Scene
} from './types.ts';
import { RESOURCE_TYPES } from './types.ts';
import { isLikelySupported } from './lna.ts';
import { redactApiKeyInAddress } from './address.ts';

export class HueApiError extends Error {
	readonly details: HueErrorDetail[];
	readonly code?: number;

	constructor(details: HueErrorDetail[], message?: string) {
		const first = details[0];
		super(message ?? (first ? `Hue API error ${first.type}: ${first.description}` : 'Hue API error'));
		this.name = 'HueApiError';
		this.details = details;
		this.code = first?.type;
	}
}

export class HueConnectionError extends Error {
	readonly problem: ConnectionProblem;

	constructor(problem: ConnectionProblem) {
		super(problem.message);
		this.name = 'HueConnectionError';
		this.problem = problem;
	}
}

export interface HueClientOptions {
	host: string;
	key?: string;
	timeoutMs?: number;
	maxConcurrent?: number;
}

type QueueTask<T> = () => Promise<T>;

export function normalizeBridgeHost(input: string): string {
	const trimmed = input.trim();
	return trimmed
		.replace(/^https?:\/\//i, '')
		.replace(/\/.*$/, '')
		.trim();
}

export class HueClient {
	readonly host: string;
	key?: string;
	writesEnabled = false;
	private readonly timeoutMs: number;
	private readonly maxConcurrent: number;
	private activeCount = 0;
	private readonly queue: Array<() => void> = [];

	constructor(opts: HueClientOptions) {
		this.host = normalizeBridgeHost(opts.host);
		this.key = opts.key;
		this.timeoutMs = opts.timeoutMs ?? 8000;
		this.maxConcurrent = opts.maxConcurrent ?? 3;
	}

	private get apiBase(): string {
		return `http://${this.host}/api`;
	}

	private enqueue<T>(task: QueueTask<T>): Promise<T> {
		return new Promise<T>((resolve, reject) => {
			const run = () => {
				this.activeCount++;
				task()
					.then(resolve, reject)
					.finally(() => {
						this.activeCount--;
						const next = this.queue.shift();
						if (next) next();
					});
			};
			if (this.activeCount < this.maxConcurrent) {
				run();
			} else {
				this.queue.push(run);
			}
		});
	}

	private async rawFetch(
		url: string,
		init: RequestInit = {},
		signal?: AbortSignal
	): Promise<Response> {
		const controller = new AbortController();
		const onAbort = () => controller.abort(signal?.reason);
		signal?.addEventListener('abort', onAbort, { once: true });
		const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), this.timeoutMs);

		try {
			const fetchInit = {
				...init,
				signal: controller.signal,
				targetAddressSpace: 'local'
			} as RequestInit;
			return await fetch(url, fetchInit);
		} catch (err) {
			if (signal?.aborted) {
				throw err;
			}
			if (err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
				throw new HueConnectionError({
					kind: 'timeout',
					message: `Timed out connecting to bridge at ${this.host}.`,
					detail: 'Verify the IP address is correct and the bridge is powered on on the same local network.'
				});
			}

			const support = isLikelySupported();
			if (!support.likelySupported) {
				throw new HueConnectionError({
					kind: 'lna-unsupported',
					message: `Your browser (${support.browserName}) cannot connect directly to an http:// Hue bridge from this HTTPS page.`,
					detail: support.reason
				});
			}

			if (err instanceof TypeError) {
				const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
				throw new HueConnectionError({
					kind: isHttps ? 'lna-denied-or-blocked' : 'unreachable',
					message: isHttps
						? `Blocked or unreachable: could not connect to http://${this.host}.`
						: `Could not reach Hue bridge at http://${this.host}.`,
					detail: isHttps
						? 'If you denied the Local Network Access prompt (or no prompt appeared), reset Local Network Access in browser site settings and try again. Also double-check the bridge IP.'
						: 'Check the bridge IP address and confirm your computer is on the same LAN/subnet.'
				});
			}

			throw new HueConnectionError({
				kind: 'unreachable',
				message: err instanceof Error ? err.message : `Failed to reach ${this.host}`
			});
		} finally {
			clearTimeout(timer);
			signal?.removeEventListener('abort', onAbort);
		}
	}

	private buildUrl(path: string, includeKey = true): string {
		const cleanPath = path.startsWith('/') ? path : `/${path}`;
		if (includeKey) {
			if (!this.key) {
				throw new Error('Bridge API key is required for this request.');
			}
			return cleanPath === '/' ? `${this.apiBase}/${this.key}` : `${this.apiBase}/${this.key}${cleanPath}`;
		}
		return `${this.apiBase}${cleanPath === '/' ? '' : cleanPath}`;
	}

	private parseHueErrors(data: unknown): HueErrorDetail[] {
		if (!Array.isArray(data)) return [];
		const errors: HueErrorDetail[] = [];
		for (const item of data) {
			if (item && typeof item === 'object' && 'error' in item) {
				const err = (item as { error: HueErrorDetail }).error;
				if (err && typeof err.type === 'number') {
					errors.push(err);
				}
			}
		}
		return errors;
	}

	async get<T>(path: string, signal?: AbortSignal): Promise<T> {
		return this.enqueue(async () => {
			const url = this.buildUrl(path, true);
			const res = await this.rawFetch(url, { method: 'GET' }, signal);
			if (!res.ok) {
				throw new HueConnectionError({
					kind: 'invalid-response',
					message: `Bridge responded with HTTP ${res.status} for GET ${path}`
				});
			}
			const data = (await res.json()) as unknown;
			const errors = this.parseHueErrors(data);
			if (errors.length > 0) {
				throw new HueApiError(errors);
			}
			return data as T;
		});
	}

	async write(
		method: 'PUT' | 'POST' | 'DELETE',
		path: string,
		body?: unknown,
		signal?: AbortSignal
	): Promise<HueResult[]> {
		if (!this.writesEnabled) {
			throw new Error('Write operations are disabled. Enable writes in the top bar first.');
		}
		return this.enqueue(async () => {
			const url = this.buildUrl(path, true);
			const init: RequestInit = { method };
			if (body !== undefined && method !== 'DELETE') {
				init.body = JSON.stringify(body);
				init.headers = { 'Content-Type': 'application/json' };
			}
			const res = await this.rawFetch(url, init, signal);
			if (!res.ok) {
				throw new HueConnectionError({
					kind: 'invalid-response',
					message: `Bridge responded with HTTP ${res.status} for ${method} ${path}`
				});
			}
			const data = (await res.json()) as HueResult[];
			const errors = this.parseHueErrors(data);
			if (errors.length > 0) {
				throw new HueApiError(errors);
			}
			return Array.isArray(data) ? data : [];
		});
	}

	/**
	 * Pairs with the bridge by polling `POST /api` until the physical link button
	 * is pressed (stops retrying on abort or non-101 API errors).
	 */
	async pair(
		deviceType = 'webhue#browser',
		opts?: {
			signal?: AbortSignal;
			onAttempt?: (attempt: number) => void;
			maxAttempts?: number;
			intervalMs?: number;
		}
	): Promise<string> {
		const maxAttempts = opts?.maxAttempts ?? 30;
		const intervalMs = opts?.intervalMs ?? 2000;

		for (let attempt = 1; attempt <= maxAttempts; attempt++) {
			opts?.onAttempt?.(attempt);
			const res = await this.rawFetch(
				this.apiBase,
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ devicetype: deviceType })
				},
				opts?.signal
			);
			if (!res.ok) {
				throw new HueConnectionError({
					kind: 'invalid-response',
					message: `Bridge responded with HTTP ${res.status} during pairing.`
				});
			}
			const data = (await res.json()) as HueResult[];
			const first = Array.isArray(data) ? data[0] : undefined;
			if (first && 'success' in first && typeof first.success.username === 'string') {
				this.key = first.success.username;
				return first.success.username;
			}
			const errors = this.parseHueErrors(data);
			if (errors.length > 0) {
				const linkButtonNotPressed = errors.some((e) => e.type === 101);
				if (!linkButtonNotPressed) {
					throw new HueApiError(errors);
				}
			}

			if (attempt < maxAttempts) {
				await new Promise<void>((resolve, reject) => {
					const timer = setTimeout(resolve, intervalMs);
					opts?.signal?.addEventListener(
						'abort',
						() => {
							clearTimeout(timer);
							reject(new DOMException('Pairing cancelled', 'AbortError'));
						},
						{ once: true }
					);
				});
			}
		}

		throw new HueApiError(
			[{ type: 101, address: '', description: 'link button not pressed' }],
			'Timed out waiting for the bridge link button to be pressed.'
		);
	}

	async fullState(signal?: AbortSignal): Promise<BridgeState> {
		const data = await this.get<Partial<BridgeState>>('/', signal);
		if (!data || typeof data !== 'object' || !data.config) {
			throw new HueConnectionError({
				kind: 'invalid-response',
				message: 'Response from bridge did not contain a valid Hue v1 state object.'
			});
		}
		return {
			lights: data.lights ?? {},
			groups: data.groups ?? {},
			config: data.config,
			schedules: data.schedules ?? {},
			scenes: data.scenes ?? {},
			rules: data.rules ?? {},
			sensors: data.sensors ?? {},
			resourcelinks: data.resourcelinks ?? {},
			...data
		} as BridgeState;
	}

	async capabilities(signal?: AbortSignal): Promise<Capabilities> {
		return this.get<Capabilities>('/capabilities', signal);
	}

	/**
	 * Fetches full scene details (including `lightstates`) using the client's
	 * concurrency-3 queue and reports progress.
	 */
	async sceneDetails(
		ids: string[],
		onProgress?: (done: number, total: number, id: string, scene?: Scene) => void,
		signal?: AbortSignal
	): Promise<Record<string, Scene>> {
		const result: Record<string, Scene> = {};
		let done = 0;
		const total = ids.length;
		await Promise.all(
			ids.map(async (id) => {
				try {
					const scene = await this.get<Scene>(`/scenes/${id}`, signal);
					result[id] = scene;
					done++;
					onProgress?.(done, total, id, scene);
				} catch {
					done++;
					onProgress?.(done, total, id);
				}
			})
		);
		return result;
	}
}

/**
 * Redacts all whitelist API keys from a BridgeState before JSON export,
 * replacing them with stable pseudonyms (app-1, app-2, ...) so owner
 * relationships and schedule command targets stay intact.
 */
export function redactBridgeState(state: BridgeState): BridgeState {
	const clone = JSON.parse(JSON.stringify(state)) as BridgeState;
	const keyMap = new Map<string, string>();
	let counter = 1;

	const getPseudo = (rawKey: string): string => {
		const existing = keyMap.get(rawKey);
		if (existing) return existing;
		const pseudo = `app-${counter++}`;
		keyMap.set(rawKey, pseudo);
		return pseudo;
	};

	// First register every whitelist entry in deterministic order.
	if (clone.config?.whitelist) {
		const redactedWhitelist: NonNullable<BridgeState['config']['whitelist']> = {};
		for (const key of Object.keys(clone.config.whitelist).sort()) {
			const pseudo = getPseudo(key);
			redactedWhitelist[pseudo] = clone.config.whitelist[key];
		}
		clone.config.whitelist = redactedWhitelist;
	}

	// Replace .owner on all resource types that carry it.
	for (const type of RESOURCE_TYPES) {
		const bucket = clone[type] as Record<string, { owner?: string }> | undefined;
		if (!bucket) continue;
		for (const item of Object.values(bucket)) {
			if (item && typeof item.owner === 'string' && item.owner.length > 0) {
				item.owner = getPseudo(item.owner);
			}
		}
	}

	// Redact /api/<key>/ prefixes in schedule command addresses.
	if (clone.schedules) {
		for (const schedule of Object.values(clone.schedules)) {
			if (schedule?.command?.address) {
				schedule.command.address = redactApiKeyInAddress(schedule.command.address, getPseudo);
			}
		}
	}

	return clone;
}
