import { describe, expect, it } from 'vitest';
import { describeAction, describeCondition, describeRule, describeSchedule } from './describe.ts';
import demoState from '../demo/demo-state.json' with { type: 'json' };
import type { BridgeState } from './types.ts';

const state = demoState as unknown as BridgeState;

describe('plain-English descriptions', () => {
	it('describes rule conditions with resource names and time intervals', () => {
		const rule = state.rules['2'];
		expect(describeCondition(rule.conditions[0], state)).toBe('Hallway motion presence = true');
		expect(describeCondition(rule.conditions[2], state)).toBe('local time is between 22:00 and 07:00');
	});

	it('describes button event codes and dx operators', () => {
		const rule = state.rules['4'];
		expect(describeCondition(rule.conditions[0], state)).toBe(
			'Bedroom dimmer buttonevent = 1002 (btn 1 short release)'
		);
		expect(describeCondition(rule.conditions[1], state)).toBe('Bedroom dimmer lastupdated changed');
	});

	it('describes scene actions with transition time', () => {
		const action = state.rules['2'].actions[0];
		expect(describeAction(action, state)).toBe(
			'set group "Hallway" to scene "Nightlight", transition 0.4s'
		);
	});

	it('describes full rule and schedule sentences', () => {
		const text = describeRule(state.rules['2'], state);
		expect(text).toContain('When Hallway motion presence = true');
		expect(text).toContain('scene "Nightlight"');

		const sched = describeSchedule(state.schedules['2'], state);
		expect(sched).toContain('Weekdays at 07:00');
		expect(sched).toContain('Downstairs Evening');
	});

	it('describes group 0 as All lights', () => {
		const sched = state.schedules['1'];
		expect(describeAction(sched.command, state)).toBe(
			'set "All lights" to on, bri 254 (100%)'
		);
	});
});
