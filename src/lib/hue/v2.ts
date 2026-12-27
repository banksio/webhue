import type {
	BehaviorInstance,
	BehaviorScript,
	V2BehaviorsResult,
	V2SummaryResource
} from './types.ts';
import { normalizeBridgeHost } from './client.ts';

interface V2Envelope<T> {
	data?: T[];
	errors?: Array<{ description?: string }>;
}

async function fetchV2Resource<T>(
	host: string,
	key: string,
	resource: string,
	timeoutMs: number
): Promise<T[]> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const url = `https://${host}/clip/v2/resource/${resource}`;
		const res = await fetch(url, {
			method: 'GET',
			headers: {
				'hue-application-key': key
			},
			signal: controller.signal,
			targetAddressSpace: 'local'
		} as RequestInit);

		if (!res.ok) {
			const err = new Error(`v2 ${resource} returned HTTP ${res.status}`) as Error & { status?: number };
			err.status = res.status;
			throw err;
		}
		const payload = (await res.json()) as V2Envelope<T>;
		return Array.isArray(payload?.data) ? payload.data : [];
	} finally {
		clearTimeout(timer);
	}
}

function normalizeIdV1(idV1: string | undefined): string | null {
	if (!idV1) return null;
	const clean = idV1.replace(/^\/+/, '');
	if (!clean.includes('/')) return null;
	return clean;
}

/**
 * Best-effort reader for Hue v2 `behavior_instance` and `behavior_script` resources.
 * Never throws: on failure (self-signed HTTPS cert, CORS preflight, timeout, etc.)
 * it returns `{ available: false, problem }`.
 */
export async function fetchBehaviors(
	rawHost: string,
	key: string,
	timeoutMs = 3500
): Promise<V2BehaviorsResult> {
	const host = normalizeBridgeHost(rawHost);
	try {
		const [instances, scripts] = await Promise.all([
			fetchV2Resource<BehaviorInstance>(host, key, 'behavior_instance', timeoutMs),
			fetchV2Resource<BehaviorScript>(host, key, 'behavior_script', timeoutMs).catch(() => [])
		]);

		// Best-effort v2 -> v1 mapping for rooms, zones, lights, devices
		const [rooms, zones, lights, scenes] = await Promise.all([
			fetchV2Resource<V2SummaryResource>(host, key, 'room', timeoutMs).catch(() => []),
			fetchV2Resource<V2SummaryResource>(host, key, 'zone', timeoutMs).catch(() => []),
			fetchV2Resource<V2SummaryResource>(host, key, 'light', timeoutMs).catch(() => []),
			fetchV2Resource<V2SummaryResource>(host, key, 'scene', timeoutMs).catch(() => [])
		]);

		const v2ToV1: Record<string, string> = {};
		const v2Names: Record<string, string> = {};

		for (const list of [rooms, zones, lights, scenes]) {
			for (const item of list) {
				if (item.metadata?.name) {
					v2Names[item.id] = item.metadata.name;
				}
				const mapped = normalizeIdV1(item.id_v1);
				if (mapped) {
					v2ToV1[item.id] = mapped;
				}
			}
		}

		return {
			available: true,
			instances,
			scripts,
			v2ToV1,
			v2Names
		};
	} catch (err) {
		if (err instanceof DOMException && err.name === 'AbortError') {
			return {
				available: false,
				problem: {
					kind: 'timeout',
					message: `Timed out reaching https://${host}/clip/v2/. The bridge may not have responded in time.`
				}
			};
		}
		if (err && typeof err === 'object' && 'status' in err && typeof err.status === 'number') {
			return {
				available: false,
				problem: {
					kind: 'http-error',
					status: err.status,
					message: `The bridge v2 API responded with HTTP ${err.status}.`
				}
			};
		}
		if (err instanceof TypeError) {
			return {
				available: false,
				problem: {
					kind: 'cert-or-cors',
					message:
						'Could not reach the v2 HTTPS API (likely self-signed certificate not yet trusted in this browser, or CORS preflight blocked).'
				}
			};
		}
		return {
			available: false,
			problem: {
				kind: 'unavailable',
				message: err instanceof Error ? err.message : 'v2 API unavailable.'
			}
		};
	}
}
