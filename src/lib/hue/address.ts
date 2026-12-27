import type { ResourceType } from './types.ts';
import { RESOURCE_TYPES } from './types.ts';

export type AddressTargetType = ResourceType | 'config';

export interface ParsedAddress {
	raw: string;
	type: AddressTargetType;
	/** Resource id (e.g. "12"), or empty string for config pseudo-resource */
	id: string;
	/** Trailing attribute path segments (e.g. ["state", "presence"]) */
	path: string[];
	/** Canonical node key like "sensors/12" or "config/localtime" */
	nodeKey: string;
}

const VALID_TYPES = new Set<string>(RESOURCE_TYPES);

/**
 * Strips an optional `/api/<key>` prefix from schedule command addresses.
 */
export function stripApiPrefix(raw: string): string {
	const trimmed = raw.trim();
	const m = trimmed.match(/^\/?api\/[^/]+(\/.*)?$/);
	if (m) {
		return m[1] || '/';
	}
	return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

/**
 * Parses a Hue v1 API address such as:
 * - "/sensors/12/state/presence" -> { type: 'sensors', id: '12', path: ['state','presence'], nodeKey: 'sensors/12' }
 * - "/api/abc123/groups/0/action" -> { type: 'groups', id: '0', path: ['action'], nodeKey: 'groups/0' }
 * - "/config/localtime" -> { type: 'config', id: 'localtime', path: ['localtime'], nodeKey: 'config/localtime' }
 * - "/rules/7" -> { type: 'rules', id: '7', path: [], nodeKey: 'rules/7' }
 */
export function parseAddress(raw: string): ParsedAddress | null {
	if (!raw || typeof raw !== 'string') return null;
	const normalized = stripApiPrefix(raw).replace(/\/+$/, '');
	const parts = normalized.split('/').filter(Boolean);
	if (parts.length < 2) return null;

	const [first, second, ...rest] = parts;

	if (first === 'config') {
		return {
			raw,
			type: 'config',
			id: second,
			path: [second, ...rest],
			nodeKey: `config/${second}`
		};
	}

	if (VALID_TYPES.has(first)) {
		const type = first as ResourceType;
		return {
			raw,
			type,
			id: second,
			path: rest,
			nodeKey: `${type}/${second}`
		};
	}

	return null;
}

export function nodeKey(type: string, id: string): string {
	return `${type}/${id}`;
}

export function splitNodeKey(key: string): { type: string; id: string } {
	const idx = key.indexOf('/');
	if (idx === -1) return { type: key, id: '' };
	return { type: key.slice(0, idx), id: key.slice(idx + 1) };
}

export function isResourceType(value: string): value is ResourceType {
	return VALID_TYPES.has(value);
}

/**
 * Redacts the API key inside a schedule command address for display/export.
 */
export function redactApiKeyInAddress(raw: string, keyMap?: (key: string) => string): string {
	const m = raw.match(/^(\/?api\/)([^/]+)(\/.*)?$/);
	if (!m) return raw;
	const replacement = keyMap ? keyMap(m[2]) : '<key>';
	return `${m[1]}${replacement}${m[3] ?? ''}`;
}
