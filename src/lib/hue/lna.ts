export type LnaPermissionState = 'granted' | 'prompt' | 'denied' | 'unknown';

export interface BrowserSupportInfo {
	likelySupported: boolean;
	isChromium: boolean;
	isSecureContext: boolean;
	isLocalhost: boolean;
	browserName: string;
	reason?: string;
}

export function isLikelySupported(): BrowserSupportInfo {
	if (typeof navigator === 'undefined' || typeof window === 'undefined') {
		return {
			likelySupported: true,
			isChromium: false,
			isSecureContext: true,
			isLocalhost: false,
			browserName: 'unknown'
		};
	}

	const ua = navigator.userAgent;
	const isEdge = /Edg\//.test(ua);
	const isOpera = /OPR\//.test(ua);
	const isBrave = Boolean((navigator as { brave?: unknown }).brave);
	const isChrome = /Chrome\//.test(ua) && !isEdge && !isOpera;
	const isFirefox = /Firefox\//.test(ua);
	const isSafari = /Safari\//.test(ua) && !/Chrome\//.test(ua) && !/Chromium\//.test(ua);
	const isChromium =
		isChrome || isEdge || isOpera || isBrave || /Chromium\//.test(ua) || Boolean((window as { chrome?: unknown }).chrome);

	let browserName = 'Unknown browser';
	if (isEdge) browserName = 'Microsoft Edge';
	else if (isOpera) browserName = 'Opera';
	else if (isBrave) browserName = 'Brave';
	else if (isChrome) browserName = 'Google Chrome';
	else if (isFirefox) browserName = 'Firefox';
	else if (isSafari) browserName = 'Safari';

	const hostname = window.location.hostname;
	const isLocalhost =
		hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
	const isSecureContext = window.isSecureContext;
	const isHttp = window.location.protocol === 'http:';

	// On http://localhost, mixed content does not apply, so any modern browser can reach http://<bridge>.
	if (isHttp && isLocalhost) {
		return {
			likelySupported: true,
			isChromium,
			isSecureContext,
			isLocalhost,
			browserName
		};
	}

	if (!isChromium) {
		return {
			likelySupported: false,
			isChromium: false,
			isSecureContext,
			isLocalhost,
			browserName,
			reason: `${browserName} does not currently support Chrome Local Network Access (LNA) from HTTPS pages to http:// LAN bridges. Use Chrome or Edge, run locally via bun run preview, or explore with Demo data / JSON import.`
		};
	}

	if (!isSecureContext) {
		return {
			likelySupported: false,
			isChromium,
			isSecureContext: false,
			isLocalhost,
			browserName,
			reason: 'This page is not running in a secure context (HTTPS or localhost), which Local Network Access requires.'
		};
	}

	return {
		likelySupported: true,
		isChromium,
		isSecureContext,
		isLocalhost,
		browserName
	};
}

/**
 * Queries the Permissions API for local-network-access (or legacy private-network-access)
 * where supported. Returns 'unknown' when the browser does not expose this permission name.
 */
export async function lnaPermissionState(): Promise<LnaPermissionState> {
	if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
		return 'unknown';
	}

	for (const name of ['local-network-access', 'local-network']) {
		try {
			const status = await navigator.permissions.query({
				name: name as PermissionName
			});
			if (status.state === 'granted' || status.state === 'prompt' || status.state === 'denied') {
				return status.state;
			}
		} catch {
			// Permission name unsupported in this browser version.
		}
	}
	return 'unknown';
}
