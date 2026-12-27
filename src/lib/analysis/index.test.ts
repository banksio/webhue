import { describe, expect, it } from 'vitest';
import { buildIndex } from './index.ts';
import { createMessyBridge } from './__fixtures__/messy-bridge.ts';

describe('buildIndex', () => {
	it('synthesizes group 0, localtime, ghost nodes, and owner edges', () => {
		const state = createMessyBridge();
		const index = buildIndex(state);

		expect(index.nodes['groups/0']?.label).toBe('All lights');
		expect(index.nodes['config/localtime']).toBeDefined();

		// Missing sensor 999 and missing scene sc-missing become ghost nodes
		expect(index.nodes['sensors/999']?.missing).toBe(true);
		expect(index.nodes['scenes/sc-missing']?.missing).toBe(true);

		// Orphan owner becomes a missing app node
		expect(index.nodes['apps/deleted-owner-xyz']?.missing).toBe(true);

		// Rule 1 recalls scene sc-bright via body.scene
		const r1Out = index.outgoing['rules/1'] ?? [];
		expect(r1Out.some((e) => e.to === 'scenes/sc-bright' && e.viaScene)).toBe(true);

		// Group 0 contains all lights
		const g0Out = index.outgoing['groups/0'] ?? [];
		expect(g0Out.filter((e) => e.kind === 'member').length).toBe(52);
	});
});
