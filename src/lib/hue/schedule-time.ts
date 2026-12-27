export type ScheduleTimeKind =
	| 'recurring'
	| 'one-off'
	| 'timer'
	| 'recurring-timer'
	| 'unknown';

export interface ParsedScheduleTime {
	raw: string;
	kind: ScheduleTimeKind;
	description: string;
	/** Bitmask for recurring days (Hue bit 6 = Mon ... bit 0 = Sun) */
	weekdayMask?: number;
	/** Random offset in seconds if Ahh:mm:ss is present */
	randomOffsetSeconds?: number;
	/** Repeat count for recurring timers (undefined means infinite) */
	repeatCount?: number;
	/** Duration in seconds for timers */
	durationSeconds?: number;
	/** Best-effort next run Date (in local time interpretation) */
	nextRun: Date | null;
	/** True for one-off schedules whose datetime is strictly before `now` */
	isExpired: boolean;
}

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
// Hue weekday bit values: Mon=64, Tue=32, Wed=16, Thu=8, Fri=4, Sat=2, Sun=1
const DAY_BITS = [64, 32, 16, 8, 4, 2, 1] as const;

export function formatWeekdayMask(mask: number): string {
	if (mask === 127) return 'Every day';
	if (mask === 124) return 'Weekdays';
	if (mask === 3) return 'Weekends';
	if (mask === 0) return 'No days';
	const days: string[] = [];
	for (let i = 0; i < 7; i++) {
		if ((mask & DAY_BITS[i]) !== 0) days.push(DAY_NAMES[i]);
	}
	return days.join(', ');
}

function parseHms(str: string): { h: number; m: number; s: number } | null {
	const m = str.match(/^(\d{2}):(\d{2}):(\d{2})$/);
	if (!m) return null;
	const h = Number(m[1]);
	const min = Number(m[2]);
	const s = Number(m[3]);
	if (h > 23 || min > 59 || s > 59) return null;
	return { h, m: min, s };
}

function formatHms(h: number, m: number, s: number): string {
	const hh = String(h).padStart(2, '0');
	const mm = String(m).padStart(2, '0');
	if (s === 0) return `${hh}:${mm}`;
	return `${hh}:${mm}:${String(s).padStart(2, '0')}`;
}

export function formatDuration(totalSeconds: number): string {
	const h = Math.floor(totalSeconds / 3600);
	const m = Math.floor((totalSeconds % 3600) / 60);
	const s = totalSeconds % 60;
	const parts: string[] = [];
	if (h > 0) parts.push(`${h}h`);
	if (m > 0) parts.push(`${m}m`);
	if (s > 0 || parts.length === 0) parts.push(`${s}s`);
	return parts.join(' ');
}

function parseLocalDateTime(dateStr: string): Date | null {
	const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/);
	if (!m) return null;
	const d = new Date(
		Number(m[1]),
		Number(m[2]) - 1,
		Number(m[3]),
		Number(m[4]),
		Number(m[5]),
		Number(m[6])
	);
	return Number.isNaN(d.getTime()) ? null : d;
}

function nextRecurringRun(mask: number, h: number, m: number, s: number, now: Date): Date | null {
	if (mask === 0) return null;
	for (let offset = 0; offset <= 7; offset++) {
		const candidate = new Date(
			now.getFullYear(),
			now.getMonth(),
			now.getDate() + offset,
			h,
			m,
			s
		);
		if (candidate.getTime() <= now.getTime()) continue;
		// Convert JS getDay() (Sun=0..Sat=6) to Hue index (Mon=0..Sun=6)
		const jsDay = candidate.getDay();
		const hueIdx = jsDay === 0 ? 6 : jsDay - 1;
		if ((mask & DAY_BITS[hueIdx]) !== 0) {
			return candidate;
		}
	}
	return null;
}

/**
 * Parses a Hue `localtime` (or `time`) schedule string into a human description
 * and best-effort next run / expiration status.
 */
export function parseScheduleTime(
	raw: string | undefined,
	now: Date = new Date()
): ParsedScheduleTime {
	if (!raw) {
		return { raw: '', kind: 'unknown', description: 'No schedule time', nextRun: null, isExpired: false };
	}

	const trimmed = raw.trim();

	// 1. Recurring weekday schedule: W[bbb]/T[hh]:[mm]:[ss] optionally with A[hh]:[mm]:[ss]
	const recMatch = trimmed.match(/^W(\d{1,3})\/T(\d{2}:\d{2}:\d{2})(?:A(\d{2}:\d{2}:\d{2}))?$/);
	if (recMatch) {
		const mask = Number(recMatch[1]);
		const t = parseHms(recMatch[2]);
		if (t && mask >= 0 && mask <= 127) {
			const rand = recMatch[3] ? parseHms(recMatch[3]) : null;
			const randSec = rand ? rand.h * 3600 + rand.m * 60 + rand.s : undefined;
			const dayText = formatWeekdayMask(mask);
			const timeText = formatHms(t.h, t.m, t.s);
			const randSuffix = randSec ? ` (± up to ${formatDuration(randSec)})` : '';
			return {
				raw: trimmed,
				kind: 'recurring',
				description: `${dayText} at ${timeText}${randSuffix}`,
				weekdayMask: mask,
				randomOffsetSeconds: randSec,
				nextRun: nextRecurringRun(mask, t.h, t.m, t.s, now),
				isExpired: false
			};
		}
	}

	// 2. Recurring timer: R[nn]/PT[hh]:[mm]:[ss] or R/PT[hh]:[mm]:[ss] (optionally A...)
	const rTimerMatch = trimmed.match(/^R(\d{0,2})\/PT(\d{2}:\d{2}:\d{2})(?:A(\d{2}:\d{2}:\d{2}))?$/);
	if (rTimerMatch) {
		const dur = parseHms(rTimerMatch[2]);
		if (dur) {
			const seconds = dur.h * 3600 + dur.m * 60 + dur.s;
			const count = rTimerMatch[1] ? Number(rTimerMatch[1]) : undefined;
			const rand = rTimerMatch[3] ? parseHms(rTimerMatch[3]) : null;
			const randSec = rand ? rand.h * 3600 + rand.m * 60 + rand.s : undefined;
			const countLabel = count !== undefined ? ` (${count}×)` : ' (infinite)';
			const randSuffix = randSec ? ` (+ random ${formatDuration(randSec)})` : '';
			return {
				raw: trimmed,
				kind: 'recurring-timer',
				description: `Every ${formatDuration(seconds)}${countLabel}${randSuffix}`,
				durationSeconds: seconds,
				repeatCount: count,
				randomOffsetSeconds: randSec,
				nextRun: null,
				isExpired: false
			};
		}
	}

	// 3. One-shot timer: PT[hh]:[mm]:[ss] optionally with A[hh]:[mm]:[ss]
	const timerMatch = trimmed.match(/^PT(\d{2}:\d{2}:\d{2})(?:A(\d{2}:\d{2}:\d{2}))?$/);
	if (timerMatch) {
		const dur = parseHms(timerMatch[1]);
		if (dur) {
			const seconds = dur.h * 3600 + dur.m * 60 + dur.s;
			const rand = timerMatch[2] ? parseHms(timerMatch[2]) : null;
			const randSec = rand ? rand.h * 3600 + rand.m * 60 + rand.s : undefined;
			const randSuffix = randSec ? ` (+ random ${formatDuration(randSec)})` : '';
			return {
				raw: trimmed,
				kind: 'timer',
				description: `Timer: ${formatDuration(seconds)}${randSuffix}`,
				durationSeconds: seconds,
				randomOffsetSeconds: randSec,
				nextRun: null,
				isExpired: false
			};
		}
	}

	// 4. Absolute datetime: [YYYY]-[MM]-[DD]T[hh]:[mm]:[ss] optionally with A[hh]:[mm]:[ss]
	const absMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:A(\d{2}:\d{2}:\d{2}))?$/);
	if (absMatch) {
		const dt = parseLocalDateTime(absMatch[1]);
		if (dt) {
			const rand = absMatch[2] ? parseHms(absMatch[2]) : null;
			const randSec = rand ? rand.h * 3600 + rand.m * 60 + rand.s : undefined;
			const isExpired = dt.getTime() < now.getTime();
			const formattedDate = `${absMatch[1].replace('T', ' ')}`;
			const randSuffix = randSec ? ` (± up to ${formatDuration(randSec)})` : '';
			return {
				raw: trimmed,
				kind: 'one-off',
				description: `Once on ${formattedDate}${randSuffix}`,
				randomOffsetSeconds: randSec,
				nextRun: isExpired ? null : dt,
				isExpired
			};
		}
	}

	return {
		raw: trimmed,
		kind: 'unknown',
		description: trimmed,
		nextRun: null,
		isExpired: false
	};
}
