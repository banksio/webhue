import type {
	BridgeState,
	Rule,
	RuleAction,
	RuleCondition,
	Schedule
} from './types.ts';
import { parseAddress } from './address.ts';
import { parseScheduleTime } from './schedule-time.ts';

function resourceName(state: BridgeState, type: string, id: string): string {
	if (type === 'groups' && id === '0') return 'All lights';
	if (type === 'config' && id === 'localtime') return 'local time';
	if (type === 'config') return `config/${id}`;
	const bucket = state[type] as Record<string, { name?: string }> | undefined;
	const item = bucket?.[id];
	if (item?.name) return item.name;
	const singular = type.endsWith('s') ? type.slice(0, -1) : type;
	return `${singular} ${id} (missing)`;
}

function formatButtonEvent(code: string | undefined): string {
	if (!code) return '?';
	const n = Number(code);
	if (Number.isNaN(n)) return code;
	const btn = Math.floor(n / 1000);
	const evt = n % 1000;
	const evtMap: Record<number, string> = {
		0: 'initial press',
		1: 'hold',
		2: 'short release',
		3: 'long release'
	};
	const evtLabel = evtMap[evt] ?? `event ${evt}`;
	return `${code} (btn ${btn} ${evtLabel})`;
}

export function describeTimeInterval(val: string | undefined): string {
	if (!val) return '?';
	// Format: T[hh]:[mm]:[ss]/T[hh]:[mm]:[ss] or W[bbb]/T.../T...
	const m = val.match(/^(?:W(\d{1,3})\/)?T(\d{2}:\d{2}):\d{2}\/T(\d{2}:\d{2}):\d{2}$/);
	if (m) {
		return `between ${m[2]} and ${m[3]}`;
	}
	return val;
}

export function describeCondition(cond: RuleCondition, state: BridgeState): string {
	const parsed = parseAddress(cond.address);
	const op = cond.operator;
	const val = cond.value;

	if (!parsed) {
		return val !== undefined ? `${cond.address} ${op} ${val}` : `${cond.address} ${op}`;
	}

	if (parsed.type === 'config' && parsed.id === 'localtime') {
		if (op === 'in') return `local time is ${describeTimeInterval(val)}`;
		if (op === 'not in') return `local time is not ${describeTimeInterval(val)}`;
		return `local time ${op} ${val ?? ''}`.trim();
	}

	const name = resourceName(state, parsed.type, parsed.id);
	const attr = parsed.path[parsed.path.length - 1] ?? parsed.path.join('.');

	const displayVal =
		attr === 'buttonevent' && (op === 'eq' || op === 'gt' || op === 'lt')
			? formatButtonEvent(val)
			: val;

	switch (op) {
		case 'eq':
			return `${name} ${attr} = ${displayVal ?? '?'}`;
		case 'gt':
			return `${name} ${attr} > ${displayVal ?? '?'}`;
		case 'lt':
			return `${name} ${attr} < ${displayVal ?? '?'}`;
		case 'dx':
			return `${name} ${attr} changed`;
		case 'ddx':
			return `${name} ${attr} unchanged for ${val ?? '?'}`;
		case 'stable':
			return `${name} ${attr} stable for ${val ?? '?'}`;
		case 'not stable':
			return `${name} ${attr} not stable for ${val ?? '?'}`;
		case 'in':
			return `${name} ${attr} in ${val ?? '?'}`;
		case 'not in':
			return `${name} ${attr} not in ${val ?? '?'}`;
		default:
			return displayVal !== undefined
				? `${name} ${attr} ${op} ${displayVal}`
				: `${name} ${attr} ${op}`;
	}
}

export function describeActionBody(
	body: Record<string, unknown> | undefined,
	state: BridgeState,
	targetType?: string
): string {
	if (!body || Object.keys(body).length === 0) return 'empty body';

	const parts: string[] = [];

	if (typeof body.scene === 'string') {
		const sceneName = resourceName(state, 'scenes', body.scene);
		parts.push(`scene "${sceneName}"`);
	}
	if (typeof body.on === 'boolean') {
		parts.push(body.on ? 'on' : 'off');
	}
	if (typeof body.bri === 'number') {
		const pct = Math.round((body.bri / 254) * 100);
		parts.push(`bri ${body.bri} (${pct}%)`);
	}
	if (typeof body.bri_inc === 'number') {
		const sign = body.bri_inc >= 0 ? '+' : '';
		parts.push(`bri ${sign}${body.bri_inc}`);
	}
	if (typeof body.ct === 'number') {
		const kelvin = body.ct > 0 ? Math.round(1_000_000 / body.ct) : 0;
		parts.push(kelvin > 0 ? `ct ${body.ct} (~${kelvin}K)` : `ct ${body.ct}`);
	}
	if (Array.isArray(body.xy) && body.xy.length === 2) {
		const x = Number(body.xy[0]).toFixed(3);
		const y = Number(body.xy[1]).toFixed(3);
		parts.push(`xy (${x}, ${y})`);
	}
	if (typeof body.hue === 'number') parts.push(`hue ${body.hue}`);
	if (typeof body.sat === 'number') parts.push(`sat ${body.sat}`);
	if (typeof body.effect === 'string') parts.push(`effect ${body.effect}`);
	if (typeof body.alert === 'string') parts.push(`alert ${body.alert}`);
	if (typeof body.status === 'number' || typeof body.status === 'string') {
		parts.push(targetType === 'schedules' || targetType === 'rules' ? `status ${body.status}` : `state.status = ${body.status}`);
	}
	if (typeof body.flag === 'boolean') parts.push(`flag = ${body.flag}`);
	if (typeof body.presence === 'boolean') parts.push(`presence = ${body.presence}`);
	if (typeof body.transitiontime === 'number') {
		parts.push(`transition ${(body.transitiontime / 10).toFixed(1)}s`);
	}

	const handled = new Set([
		'scene',
		'on',
		'bri',
		'bri_inc',
		'ct',
		'xy',
		'hue',
		'sat',
		'effect',
		'alert',
		'status',
		'flag',
		'presence',
		'transitiontime'
	]);
	for (const [k, v] of Object.entries(body)) {
		if (!handled.has(k)) {
			parts.push(`${k}=${JSON.stringify(v)}`);
		}
	}

	return parts.join(', ');
}

export function describeAction(action: RuleAction, state: BridgeState): string {
	const parsed = parseAddress(action.address);
	const bodyDesc = describeActionBody(action.body, state, parsed?.type);

	if (!parsed) {
		return `${action.method} ${action.address} (${bodyDesc})`;
	}

	const name = resourceName(state, parsed.type, parsed.id);
	const singular =
		parsed.type === 'groups' && parsed.id === '0'
			? ''
			: parsed.type.endsWith('s')
				? `${parsed.type.slice(0, -1)} `
				: `${parsed.type} `;

	if (action.method === 'DELETE') {
		return `delete ${singular}"${name}"`;
	}

	return `set ${singular}"${name}" to ${bodyDesc}`;
}

export function describeRule(rule: Rule, state: BridgeState): string {
	const conds = rule.conditions.map((c) => describeCondition(c, state)).join(' AND ');
	const acts = rule.actions.map((a) => describeAction(a, state)).join('; ');
	return `When ${conds || '(no conditions)'} → ${acts || '(no actions)'}`;
}

export function describeSchedule(schedule: Schedule, state: BridgeState, now?: Date): string {
	const t = parseScheduleTime(schedule.localtime ?? schedule.time, now);
	const act = describeAction(schedule.command, state);
	return `${t.description} → ${act}`;
}

/**
 * Resolves a human-readable summary of what an action or scene sets a specific light to.
 */
export function describeLightEffect(
	body: Record<string, unknown> | undefined,
	state: BridgeState,
	lightId: string
): string {
	if (!body) return 'unknown change';
	if (typeof body.scene === 'string') {
		const scene = state.scenes[body.scene];
		if (!scene) return `recall deleted scene ${body.scene}`;
		const ls = scene.lightstates?.[lightId];
		if (ls) {
			return `scene "${scene.name}": ${describeActionBody(ls as Record<string, unknown>, state, 'lights')}`;
		}
		if (scene.lights?.includes(lightId)) {
			return `scene "${scene.name}" (light state not loaded)`;
		}
		return `scene "${scene.name}"`;
	}
	return describeActionBody(body, state, 'lights');
}
