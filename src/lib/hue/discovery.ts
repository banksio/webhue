export interface DiscoveredBridge {
	id: string;
	internalipaddress: string;
	port?: number;
}

export interface DiscoveryResult {
	bridges: DiscoveredBridge[];
	error?: string;
}

/**
 * Best-effort discovery via Philips Hue's cloud discovery endpoint.
 * This endpoint is rate-limited and may fail due to CORS or offline status,
 * so callers should always offer manual IP entry.
 */
export async function discoverBridges(timeoutMs = 5000): Promise<DiscoveryResult> {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		const res = await fetch('https://discovery.meethue.com/', {
			signal: controller.signal
		});
		if (res.status === 429) {
			return {
				bridges: [],
				error: 'discovery.meethue.com rate-limited this request (HTTP 429). Enter your bridge IP manually.'
			};
		}
		if (!res.ok) {
			return {
				bridges: [],
				error: `Discovery returned HTTP ${res.status}. Enter your bridge IP manually.`
			};
		}
		const data = (await res.json()) as unknown;
		if (!Array.isArray(data)) {
			return { bridges: [], error: 'Unexpected discovery response. Enter your bridge IP manually.' };
		}
		const bridges = data.filter(
			(item): item is DiscoveredBridge =>
				typeof item === 'object' &&
				item !== null &&
				typeof (item as DiscoveredBridge).internalipaddress === 'string'
		);
		return { bridges };
	} catch (err) {
		const msg =
			err instanceof DOMException && err.name === 'AbortError'
				? 'Discovery timed out.'
				: 'Could not reach discovery.meethue.com (CORS, offline, or blocked).';
		return { bridges: [], error: `${msg} Enter your bridge IP manually.` };
	} finally {
		clearTimeout(timer);
	}
}
