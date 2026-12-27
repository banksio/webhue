import { describe, expect, it } from 'vitest';
import { parseAddress, redactApiKeyInAddress, stripApiPrefix } from './address.ts';
import { redactBridgeState } from './client.ts';
import { createMessyBridge } from '../analysis/__fixtures__/messy-bridge.ts';

describe('address parsing', () => {
	it('parses sensor condition address', () => {
		const res = parseAddress('/sensors/12/state/presence');
		expect(res).toEqual({
			raw: '/sensors/12/state/presence',
			type: 'sensors',
			id: '12',
			path: ['state', 'presence'],
			nodeKey: 'sensors/12'
		});
	});

	it('strips /api/<key> prefix from schedule command addresses', () => {
		expect(stripApiPrefix('/api/secret-key/groups/0/action')).toBe('/groups/0/action');
		const res = parseAddress('/api/secret-key/groups/0/action');
		expect(res?.type).toBe('groups');
		expect(res?.id).toBe('0');
		expect(res?.path).toEqual(['action']);
		expect(res?.nodeKey).toBe('groups/0');
	});

	it('parses /config/localtime pseudo-resource', () => {
		const res = parseAddress('/config/localtime');
		expect(res).toEqual({
			raw: '/config/localtime',
			type: 'config',
			id: 'localtime',
			path: ['localtime'],
			nodeKey: 'config/localtime'
		});
	});

	it('returns null for invalid addresses', () => {
		expect(parseAddress('')).toBeNull();
		expect(parseAddress('/unknown/1')).toBeNull();
		expect(parseAddress('/lights')).toBeNull();
	});

	it('redacts API key in schedule addresses', () => {
		expect(redactApiKeyInAddress('/api/abc123/groups/1/action')).toBe('/api/<key>/groups/1/action');
		expect(redactApiKeyInAddress('/api/abc123/groups/1/action', () => 'app-1')).toBe(
			'/api/app-1/groups/1/action'
		);
	});
});

describe('redactBridgeState', () => {
	it('replaces whitelist keys with stable pseudonyms across whitelist, owners, and schedules', () => {
		const state = createMessyBridge();
		const redacted = redactBridgeState(state);
		const keys = Object.keys(redacted.config.whitelist ?? {});
		expect(keys).toEqual(['app-1', 'app-2']);
		expect(redacted.config.whitelist?.['live-key-1111']).toBeUndefined();
		expect(redacted.rules['1'].owner).toBe('app-1');
		expect(redacted.schedules['1'].command.address).toMatch(/^\/api\/app-\d+\/groups\/0\/action$/);
		// Orphan owner also pseudonymized rather than leaking raw token
		expect(redacted.rules['3'].owner).not.toBe('deleted-owner-xyz');
		expect(redacted.rules['3'].owner).toMatch(/^app-\d+$/);
	});
});
