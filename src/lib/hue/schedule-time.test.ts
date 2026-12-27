import { describe, expect, it } from 'vitest';
import { formatWeekdayMask, parseScheduleTime } from './schedule-time.ts';

describe('schedule-time parsing', () => {
	const now = new Date(2026, 11, 27, 1, 10, 0); // Sun Dec 27 2026 01:10 local

	it('parses weekday recurring schedule', () => {
		const res = parseScheduleTime('W124/T07:00:00', now);
		expect(res.kind).toBe('recurring');
		expect(res.description).toBe('Weekdays at 07:00');
		expect(res.isExpired).toBe(false);
		expect(res.nextRun).not.toBeNull();
		// Sunday -> next weekday is Monday Dec 28
		expect(res.nextRun?.getDay()).toBe(1);
		expect(res.nextRun?.getHours()).toBe(7);
	});

	it('parses recurring schedule with random offset', () => {
		const res = parseScheduleTime('W127/T23:00:00A00:30:00', now);
		expect(res.kind).toBe('recurring');
		expect(res.description).toBe('Every day at 23:00 (± up to 30m)');
		expect(res.randomOffsetSeconds).toBe(1800);
	});

	it('parses one-shot and recurring timers', () => {
		const timer = parseScheduleTime('PT00:10:00', now);
		expect(timer.kind).toBe('timer');
		expect(timer.description).toBe('Timer: 10m');
		expect(timer.durationSeconds).toBe(600);

		const rec = parseScheduleTime('R05/PT00:01:00', now);
		expect(rec.kind).toBe('recurring-timer');
		expect(rec.description).toBe('Every 1m (5×)');
		expect(rec.repeatCount).toBe(5);
	});

	it('detects expired absolute one-off schedule', () => {
		const past = parseScheduleTime('2025-12-31T23:59:00', now);
		expect(past.kind).toBe('one-off');
		expect(past.isExpired).toBe(true);
		expect(past.nextRun).toBeNull();

		const future = parseScheduleTime('2027-01-01T00:00:00', now);
		expect(future.isExpired).toBe(false);
		expect(future.nextRun).not.toBeNull();
	});

	it('formats custom weekday masks', () => {
		expect(formatWeekdayMask(127)).toBe('Every day');
		expect(formatWeekdayMask(124)).toBe('Weekdays');
		expect(formatWeekdayMask(3)).toBe('Weekends');
		expect(formatWeekdayMask(64 + 16)).toBe('Mon, Wed');
	});
});
