import type { BridgeState, Capabilities } from '../../hue/types.ts';

export const MESSY_NOW = new Date('2026-12-27T01:10:00Z');

export const messyCapabilities: Capabilities = {
	lights: { available: 10, total: 63 },
	groups: { available: 60, total: 64 },
	scenes: { available: 190, total: 200 },
	schedules: { available: 12, total: 100 },
	rules: { available: 50, total: 250 },
	sensors: { available: 5, total: 64 },
	resourcelinks: { available: 60, total: 64 }
};

export function createMessyBridge(): BridgeState {
	const lights: BridgeState['lights'] = {};
	for (let i = 1; i <= 52; i++) {
		lights[String(i)] = {
			name: `Light ${i}`,
			type: 'Extended color light',
			state: { on: false, bri: 100, reachable: i !== 52 }
		};
	}

	return {
		lights,
		groups: {
			'1': { name: 'Bedroom', type: 'Room', lights: ['1', '2'], state: { all_on: false, any_on: false } },
			'2': { name: 'Hallway', type: 'Room', lights: ['3'], state: { all_on: false, any_on: false } }
		},
		config: {
			name: 'Messy Test Bridge',
			localtime: '2026-12-27T01:10:00',
			whitelist: {
				'live-key-1111': {
					name: 'Hue App',
					'create date': '2024-01-01T00:00:00',
					'last use date': '2026-12-26T20:00:00'
				},
				'stale-key-9999': {
					name: 'Old App',
					'create date': '2020-01-01T00:00:00',
					'last use date': '2022-01-01T00:00:00'
				}
			}
		},
		scenes: {
			'sc-bright': {
				name: 'Bright',
				group: '1',
				lights: ['1', '2'],
				owner: 'live-key-1111',
				recycle: false,
				lightstates: {
					'1': { on: true, bri: 254 },
					'2': { on: true, bri: 254 }
				}
			},
			'sc-off': {
				name: 'Dimmed',
				group: '1',
				lights: ['1', '2'],
				owner: 'live-key-1111',
				recycle: false,
				lightstates: {
					'1': { on: false },
					'2': { on: true, bri: 20 }
				}
			},
			'sc-unused': {
				name: 'Unused Scene',
				group: '1',
				lights: ['1'],
				owner: 'live-key-1111',
				recycle: false
			}
		},
		sensors: {
			'1': {
				name: 'Bedroom Dimmer',
				type: 'ZLLSwitch',
				state: { buttonevent: 1002 },
				config: { on: true, reachable: true, battery: 10 }
			},
			'2': {
				name: 'Loop Flag A',
				type: 'CLIPGenericFlag',
				owner: 'live-key-1111',
				state: { flag: false }
			},
			'3': {
				name: 'Loop Flag B',
				type: 'CLIPGenericFlag',
				owner: 'live-key-1111',
				state: { flag: false }
			},
			'4': {
				name: 'Upstream Flag',
				type: 'CLIPGenericFlag',
				owner: 'live-key-1111',
				state: { flag: true }
			},
			'5': {
				name: 'Orphan CLIP',
				type: 'CLIPGenericFlag',
				owner: 'live-key-1111',
				state: { flag: false }
			}
		},
		rules: {
			// Conflicting pair on same button press targeting Bedroom lights
			'1': {
				name: 'Dimmer Bright',
				owner: 'live-key-1111',
				lasttriggered: '2026-12-27T01:05:00',
				timestriggered: 1500,
				status: 'enabled',
				conditions: [
					{ address: '/sensors/1/state/buttonevent', operator: 'eq', value: '1002' }
				],
				actions: [
					{ address: '/groups/1/action', method: 'PUT', body: { scene: 'sc-bright' } }
				]
			},
			'2': {
				name: 'Dimmer Off Conflict',
				owner: 'live-key-1111',
				lasttriggered: '2026-12-26T20:00:00',
				timestriggered: 20,
				status: 'enabled',
				conditions: [
					{ address: '/sensors/1/state/buttonevent', operator: 'eq', value: '1002' }
				],
				actions: [
					{ address: '/groups/1/action', method: 'PUT', body: { scene: 'sc-off' } }
				]
			},
			// Orphan-owner rule triggered via CLIP sensor written by schedule 2
			'3': {
				name: 'Deleted Owner Rule',
				owner: 'deleted-owner-xyz',
				lasttriggered: '2026-12-27T01:09:00',
				timestriggered: 5,
				status: 'enabled',
				conditions: [
					{ address: '/sensors/4/state/flag', operator: 'eq', value: 'true' }
				],
				actions: [
					{ address: '/lights/1/state', method: 'PUT', body: { on: true, bri: 200 } }
				]
			},
			// Rule loop: 4 writes sensor 3, 5 reads sensor 3 & writes sensor 2, 4 reads sensor 2
			'4': {
				name: 'Loop Rule 1',
				owner: 'live-key-1111',
				lasttriggered: 'none',
				timestriggered: 0,
				status: 'enabled',
				conditions: [
					{ address: '/sensors/2/state/flag', operator: 'eq', value: 'true' }
				],
				actions: [
					{ address: '/sensors/3/state', method: 'PUT', body: { flag: true } }
				]
			},
			'5': {
				name: 'Loop Rule 2',
				owner: 'live-key-1111',
				lasttriggered: 'none',
				timestriggered: 0,
				status: 'enabled',
				conditions: [
					{ address: '/sensors/3/state/flag', operator: 'eq', value: 'true' }
				],
				actions: [
					{ address: '/sensors/2/state', method: 'PUT', body: { flag: true } }
				]
			},
			// Broken ref + resourcedeleted
			'6': {
				name: 'Broken Rule',
				owner: 'live-key-1111',
				lasttriggered: 'none',
				timestriggered: 0,
				status: 'resourcedeleted',
				conditions: [
					{ address: '/sensors/999/state/presence', operator: 'eq', value: 'true' }
				],
				actions: [
					{ address: '/groups/1/action', method: 'PUT', body: { scene: 'sc-missing' } }
				]
			}
		},
		schedules: {
			'1': {
				name: 'All Lights 3am',
				command: { address: '/api/live-key-1111/groups/0/action', method: 'PUT', body: { on: true } },
				localtime: 'W127/T03:00:00',
				status: 'enabled',
				owner: 'live-key-1111'
			},
			'2': {
				name: 'Set Upstream Flag',
				command: { address: '/api/live-key-1111/sensors/4/state', method: 'PUT', body: { flag: true } },
				localtime: 'W127/T02:55:00',
				status: 'enabled',
				owner: 'live-key-1111'
			},
			'3': {
				name: 'Past One-Off',
				command: { address: '/api/live-key-1111/groups/2/action', method: 'PUT', body: { on: false } },
				localtime: '2025-05-01T12:00:00',
				status: 'disabled',
				owner: 'live-key-1111'
			}
		},
		resourcelinks: {
			'1': {
				name: 'Linked Bundle',
				owner: 'live-key-1111',
				links: ['/rules/1', '/rules/4', '/rules/5', '/sensors/2', '/sensors/3']
			}
		}
	};
}
