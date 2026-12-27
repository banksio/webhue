import { describe, expect, it } from 'vitest';
import { buildIndex } from './index.ts';
import { runChecks } from './lint.ts';
import { createMessyBridge, MESSY_NOW, messyCapabilities } from './__fixtures__/messy-bridge.ts';

describe('runChecks on messy-bridge fixture', () => {
	const state = createMessyBridge();
	const index = buildIndex(state, messyCapabilities);
	const findings = runChecks(index, MESSY_NOW);
	const checks = new Set(findings.map((f) => f.check));

	it('detects every single planted lint issue', () => {
		const expectedChecks = [
			'broken-ref',
			'rule-resourcedeleted',
			'rule-loop',
			'orphan-owner',
			'unlinked-automation',
			'all-lights-target',
			'conflicting-rules',
			'expired-schedule',
			'orphan-clip-sensor',
			'unused-scene',
			'hot-rule',
			'near-limit',
			'stale-app',
			'device-health'
		];
		for (const c of expectedChecks) {
			expect(checks.has(c as never), `expected finding check "${c}"`).toBe(true);
		}
	});

	it('catches the exact rule loop between rules/4 and rules/5', () => {
		const loop = findings.find((f) => f.check === 'rule-loop');
		expect(loop?.severity).toBe('error');
		expect(loop?.refs).toEqual(['rules/4', 'rules/5']);
	});

	it('catches the conflicting rules 1 and 2 on Bedroom lights', () => {
		const conflict = findings.find((f) => f.check === 'conflicting-rules');
		expect(conflict?.refs).toEqual(['rules/1', 'rules/2']);
	});

	it('catches orphan owner on rules/3', () => {
		const orphan = findings.find((f) => f.check === 'orphan-owner' && f.refs.includes('rules/3'));
		expect(orphan).toBeDefined();
		expect(orphan?.quickFix?.method).toBe('PUT');
		expect(orphan?.quickFix?.path).toBe('/rules/3');
	});

	it('catches near-limit for lights (52/63 >= 80%)', () => {
		const near = findings.find((f) => f.check === 'near-limit');
		expect(near?.title).toContain('Lights');
	});

	it('ignores self-resetting CLIP status rules but flags true self-loops', () => {
		const resetBridge = createMessyBridge();
		resetBridge.rules = {
			reset: {
				name: 'Motion off reset',
				status: 'enabled',
				conditions: [{ address: '/sensors/2/state/status', operator: 'eq', value: '1' }],
				actions: [{ address: '/sensors/2/state', method: 'PUT', body: { status: 0 } }]
			},
			selfloop: {
				name: 'True self loop',
				status: 'enabled',
				conditions: [{ address: '/sensors/3/state/flag', operator: 'eq', value: 'true' }],
				actions: [{ address: '/sensors/3/state', method: 'PUT', body: { flag: true } }]
			}
		};
		const loopFindings = runChecks(buildIndex(resetBridge), MESSY_NOW).filter(
			(f) => f.check === 'rule-loop'
		);
		expect(loopFindings.length).toBe(1);
		expect(loopFindings[0].refs).toEqual(['rules/selfloop']);
	});
});
