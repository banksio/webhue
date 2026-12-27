import { describe, expect, it } from 'vitest';
import { buildIndex } from './index.ts';
import { traceLight } from './trace.ts';
import { createMessyBridge } from './__fixtures__/messy-bridge.ts';

describe('traceLight', () => {
	const state = createMessyBridge();
	const index = buildIndex(state);

	it('traces light 1 upstream through CLIP sensor to schedule and sorts most-recent first', () => {
		const causes = traceLight(index, '1');
		expect(causes.length).toBeGreaterThanOrEqual(4);

		// Most recently triggered rule should be first: rules/3 (01:09:00) before rules/1 (01:05:00) before rules/2 (20:00)
		expect(causes[0].automationKey).toBe('rules/3');
		expect(causes[0].isOrphanOwner).toBe(true);
		// Upstream chain should reach schedule 2 via CLIP sensor 4
		expect(causes[0].steps.some((s) => s.nodeKey === 'schedules/2')).toBe(true);
		expect(causes[0].steps.some((s) => s.nodeKey === 'sensors/4')).toBe(true);
		expect(causes[0].effect).toContain('on');

		// Next most recent is rules/1 via scene sc-bright
		expect(causes[1].automationKey).toBe('rules/1');
		expect(causes[1].steps.some((s) => s.nodeKey === 'scenes/sc-bright')).toBe(true);
		expect(causes[1].effect).toContain('Bright');
		expect(causes[1].effect).toContain('bri 254');

		// Group 0 schedule should also appear
		expect(causes.some((c) => c.automationKey === 'schedules/1')).toBe(true);
	});

	it('returns empty array for unknown light', () => {
		expect(traceLight(index, '9999')).toEqual([]);
	});
});
