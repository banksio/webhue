import type { BridgeIndex } from './index.ts';
import { getAppDisplayName, isClipSensor } from './index.ts';
import { parseAddress } from '../hue/address.ts';
import { parseScheduleTime } from '../hue/schedule-time.ts';
import type { Rule, RuleAction } from '../hue/types.ts';

export type FindingSeverity = 'error' | 'warn' | 'info';

export type FindingCheck =
	| 'broken-ref'
	| 'rule-resourcedeleted'
	| 'rule-loop'
	| 'orphan-owner'
	| 'unlinked-automation'
	| 'all-lights-target'
	| 'conflicting-rules'
	| 'expired-schedule'
	| 'orphan-clip-sensor'
	| 'unused-scene'
	| 'hot-rule'
	| 'near-limit'
	| 'stale-app'
	| 'device-health';

export interface Finding {
	id: string;
	check: FindingCheck;
	severity: FindingSeverity;
	title: string;
	detail: string;
	/** Canonical node keys like "rules/7", "sensors/12", "apps/abc" */
	refs: string[];
	/** Optional quick-fix hint for UI when writes are enabled */
	quickFix?: {
		label: string;
		method: 'PUT' | 'DELETE';
		path: string;
		body?: Record<string, unknown>;
	};
}

const CHECK_ORDER: FindingSeverity[] = ['error', 'warn', 'info'];

function isOwnedByExistingApp(index: BridgeIndex, owner: string | undefined): boolean {
	if (!owner) return true;
	return Boolean(index.state.config?.whitelist && owner in index.state.config.whitelist);
}

function isSelfResettingEdge(
	rule: Rule,
	sensorKey: string,
	actionBody: Record<string, unknown> | undefined
): boolean {
	if (!actionBody) return false;
	const entries = Object.entries(actionBody);
	if (entries.length === 0) return false;
	const eqConditions = (rule.conditions ?? []).filter((c) => {
		const p = parseAddress(c.address);
		return p?.nodeKey === sensorKey && c.operator === 'eq' && c.value !== undefined;
	});
	if (eqConditions.length === 0) return false;
	return eqConditions.every((cond) => {
		const p = parseAddress(cond.address);
		const attr = p?.path[p.path.length - 1];
		if (!attr || !(attr in actionBody)) return false;
		return String(actionBody[attr]) !== String(cond.value);
	});
}

/**
 * Computes strongly connected components using Tarjan's algorithm to detect
 * rule -> CLIP sensor write -> rule condition cycles.
 */
function findRuleLoops(index: BridgeIndex): string[][] {
	const ruleKeys = Object.keys(index.state.rules ?? {}).map((id) => `rules/${id}`);
	const adj = new Map<string, Set<string>>();

	for (const rKey of ruleKeys) {
		adj.set(rKey, new Set());
		const rule = index.state.rules[rKey.slice('rules/'.length)];
		const out = index.outgoing[rKey] ?? [];
		for (const edge of out) {
			if (edge.kind !== 'action' || !edge.to.startsWith('sensors/')) continue;
			const sensorId = edge.to.slice('sensors/'.length);
			const sensor = index.state.sensors[sensorId];
			if (!isClipSensor(sensor)) continue;
			const actionBody = (edge.raw as RuleAction | undefined)?.body;
			// Which rules have this sensor as a condition?
			const condRules = index.outgoing[edge.to] ?? [];
			for (const ce of condRules) {
				if (ce.kind !== 'condition' || !ce.to.startsWith('rules/')) continue;
				if (ce.to === rKey && rule && isSelfResettingEdge(rule, edge.to, actionBody)) {
					continue;
				}
				adj.get(rKey)!.add(ce.to);
			}
		}
	}

	let idx = 0;
	const indices = new Map<string, number>();
	const lowlink = new Map<string, number>();
	const stack: string[] = [];
	const onStack = new Set<string>();
	const loops: string[][] = [];

	function strongConnect(v: string) {
		indices.set(v, idx);
		lowlink.set(v, idx);
		idx++;
		stack.push(v);
		onStack.add(v);

		for (const w of adj.get(v) ?? []) {
			if (!indices.has(w)) {
				strongConnect(w);
				lowlink.set(v, Math.min(lowlink.get(v)!, lowlink.get(w)!));
			} else if (onStack.has(w)) {
				lowlink.set(v, Math.min(lowlink.get(v)!, indices.get(w)!));
			}
		}

		if (lowlink.get(v) === indices.get(v)) {
			const scc: string[] = [];
			let w: string;
			do {
				w = stack.pop()!;
				onStack.delete(w);
				scc.push(w);
			} while (w !== v);

			if (scc.length > 1) {
				loops.push(scc.sort());
			} else if (scc.length === 1 && adj.get(v)?.has(v)) {
				// Self-loop: rule writes a CLIP sensor it also watches
				loops.push(scc);
			}
		}
	}

	for (const rKey of ruleKeys) {
		if (!indices.has(rKey)) strongConnect(rKey);
	}

	return loops;
}

function ruleConditionSignature(rule: Rule): string {
	return (rule.conditions ?? [])
		.map((c) => {
			const p = parseAddress(c.address);
			return `${p?.nodeKey ?? c.address}|${p?.path.join('/') ?? ''}|${c.operator}|${c.value ?? ''}`;
		})
		.sort()
		.join('&&');
}

function getActionLightTargets(index: BridgeIndex, action: RuleAction): Map<string, string> {
	// lightId -> outcome signature (e.g. "on:true", "on:false", "bri:254", "scene:abc")
	const result = new Map<string, string>();
	const body = action.body ?? {};
	const parsed = parseAddress(action.address);

	const lightOutcome = (lightId: string): string | null => {
		if (typeof body.scene === 'string') {
			const scene = index.state.scenes[body.scene];
			const ls = scene?.lightstates?.[lightId];
			if (ls) {
				const parts: string[] = [];
				if (typeof ls.on === 'boolean') parts.push(`on:${ls.on}`);
				if (typeof ls.bri === 'number') parts.push(`bri:${ls.bri}`);
				if (parts.length > 0) return parts.join(',');
			}
			return `scene:${body.scene}`;
		}
		const parts: string[] = [];
		if (typeof body.on === 'boolean') parts.push(`on:${body.on}`);
		if (typeof body.bri === 'number') parts.push(`bri:${body.bri}`);
		if (typeof body.ct === 'number') parts.push(`ct:${body.ct}`);
		return parts.length > 0 ? parts.join(',') : null;
	};

	if (parsed?.type === 'lights') {
		const o = lightOutcome(parsed.id);
		if (o) result.set(parsed.id, o);
	} else if (parsed?.type === 'groups') {
		const lights =
			parsed.id === '0'
				? Object.keys(index.state.lights ?? {})
				: (index.state.groups[parsed.id]?.lights ?? []);
		for (const lid of lights) {
			const o = lightOutcome(lid);
			if (o) result.set(lid, o);
		}
	}
	return result;
}

function parseHueTimestamp(value: string | undefined): Date | null {
	if (!value || value === 'none' || value === 'unknown') return null;
	const iso = value.endsWith('Z') ? value : `${value}Z`;
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? null : d;
}

export function runChecks(index: BridgeIndex, now: Date = new Date()): Finding[] {
	const findings: Finding[] = [];
	const state = index.state;

	// 1. broken-ref (error)
	const seenBroken = new Set<string>();
	for (const edge of index.edges) {
		if (edge.kind === 'owner' || edge.kind === 'v2-target') continue;
		const srcMissing = index.nodes[edge.from]?.missing;
		const dstMissing = index.nodes[edge.to]?.missing;
		if (edge.kind === 'condition' && srcMissing) {
			const key = `${edge.to}:${edge.from}`;
			if (!seenBroken.has(key)) {
				seenBroken.add(key);
				findings.push({
					id: `broken-ref:${key}`,
					check: 'broken-ref',
					severity: 'error',
					title: `Broken reference in ${index.nodes[edge.to]?.label ?? edge.to}`,
					detail: `Condition watches missing resource ${edge.from}.`,
					refs: [edge.to, edge.from]
				});
			}
		} else if (dstMissing) {
			const key = `${edge.from}:${edge.to}:${edge.kind}`;
			if (!seenBroken.has(key)) {
				seenBroken.add(key);
				findings.push({
					id: `broken-ref:${key}`,
					check: 'broken-ref',
					severity: 'error',
					title: `Broken reference in ${index.nodes[edge.from]?.label ?? edge.from}`,
					detail: `${edge.kind} points to missing resource ${edge.to}.`,
					refs: [edge.from, edge.to]
				});
			}
		}
	}

	// 2. rule-resourcedeleted (error)
	for (const [ruleId, rule] of Object.entries(state.rules ?? {})) {
		if (rule.status === 'resourcedeleted') {
			findings.push({
				id: `rule-resourcedeleted:rules/${ruleId}`,
				check: 'rule-resourcedeleted',
				severity: 'error',
				title: `Rule "${rule.name}" has deleted resources`,
				detail: `The bridge marked this rule status "resourcedeleted" so it can no longer run cleanly.`,
				refs: [`rules/${ruleId}`],
				quickFix: {
					label: 'Delete rule',
					method: 'DELETE',
					path: `/rules/${ruleId}`
				}
			});
		}
	}

	// 3. rule-loop (error) — Tarjan SCC over rule -> CLIP sensor -> rule
	for (const loop of findRuleLoops(index)) {
		const names = loop.map((k) => `"${index.nodes[k]?.label ?? k}"`).join(' ↔ ');
		const isSelf = loop.length === 1;
		findings.push({
			id: `rule-loop:${loop.join(',')}`,
			check: 'rule-loop',
			severity: 'error',
			title: isSelf ? `Self-loop on rule ${names}` : `Rule loop detected (${loop.length} rules)`,
			detail: isSelf
				? `${names} writes a CLIP sensor that it also uses as a condition.`
				: `Feedback cycle via CLIP sensors: ${names}.`,
			refs: loop
		});
	}

	// 4. orphan-owner (warn)
	for (const type of ['rules', 'schedules', 'sensors', 'resourcelinks', 'scenes'] as const) {
		const bucket = state[type] as Record<string, { name?: string; owner?: string; status?: string }> | undefined;
		if (!bucket) continue;
		for (const [id, item] of Object.entries(bucket)) {
			if (item.owner && !isOwnedByExistingApp(index, item.owner)) {
				const ref = `${type}/${id}`;
				const quickFix =
					type === 'rules' && item.status !== 'disabled'
						? { label: 'Disable rule', method: 'PUT' as const, path: `/rules/${id}`, body: { status: 'disabled' } }
						: type === 'schedules' && item.status !== 'disabled'
							? { label: 'Disable schedule', method: 'PUT' as const, path: `/schedules/${id}`, body: { status: 'disabled' } }
							: undefined;
				findings.push({
					id: `orphan-owner:${ref}`,
					check: 'orphan-owner',
					severity: 'warn',
					title: `Orphaned ${type.slice(0, -1)} "${item.name ?? id}"`,
					detail: `Owned by ${getAppDisplayName(index, item.owner)}, which is no longer in the bridge whitelist.`,
					refs: [ref, `apps/${item.owner}`],
					quickFix
				});
			}
		}
	}

	// 5. unlinked-automation (warn)
	const linkedTargets = new Set<string>();
	const ownersUsingLinks = new Set<string>();
	for (const rl of Object.values(state.resourcelinks ?? {})) {
		if (rl.owner) ownersUsingLinks.add(rl.owner);
		for (const link of rl.links ?? []) {
			const parsed = parseAddress(link);
			if (parsed) linkedTargets.add(parsed.nodeKey);
		}
	}
	for (const type of ['rules', 'schedules', 'sensors'] as const) {
		const bucket = state[type] as Record<string, { name?: string; owner?: string; type?: string }> | undefined;
		if (!bucket) continue;
		for (const [id, item] of Object.entries(bucket)) {
			if (type === 'sensors' && !isClipSensor(item)) continue;
			const key = `${type}/${id}`;
			if (item.owner && ownersUsingLinks.has(item.owner) && !linkedTargets.has(key)) {
				findings.push({
					id: `unlinked-automation:${key}`,
					check: 'unlinked-automation',
					severity: 'warn',
					title: `Unlinked ${type.slice(0, -1)} "${item.name ?? id}"`,
					detail: `Not referenced by any resourcelink, even though owner "${getAppDisplayName(index, item.owner)}" bundles other resources in resourcelinks. Possible leftover from a deleted automation.`,
					refs: [key, `apps/${item.owner}`]
				});
			}
		}
	}

	// 6. all-lights-target (warn)
	for (const edge of index.edges) {
		if ((edge.kind === 'action' || edge.kind === 'schedule') && edge.to === 'groups/0') {
			const srcNode = index.nodes[edge.from];
			const isRule = edge.from.startsWith('rules/');
			const srcId = srcNode?.id;
			findings.push({
				id: `all-lights-target:${edge.from}`,
				check: 'all-lights-target',
				severity: 'warn',
				title: `${isRule ? 'Rule' : 'Schedule'} "${srcNode?.label ?? edge.from}" targets All lights (group 0)`,
				detail: `Acting on /groups/0 affects every light on the bridge at once.`,
				refs: [edge.from, 'groups/0'],
				quickFix:
					srcId && srcNode?.status !== 'disabled'
						? {
								label: `Disable ${isRule ? 'rule' : 'schedule'}`,
								method: 'PUT',
								path: `/${isRule ? 'rules' : 'schedules'}/${srcId}`,
								body: { status: 'disabled' }
							}
						: undefined
			});
		}
	}

	// 7. conflicting-rules (warn)
	const byCond = new Map<string, Array<{ id: string; rule: Rule }>>();
	for (const [id, rule] of Object.entries(state.rules ?? {})) {
		if (rule.status !== 'enabled') continue;
		const sig = ruleConditionSignature(rule);
		if (!sig) continue;
		const list = byCond.get(sig) ?? [];
		list.push({ id, rule });
		byCond.set(sig, list);
	}
	for (const [, group] of byCond) {
		if (group.length < 2) continue;
		for (let i = 0; i < group.length; i++) {
			for (let j = i + 1; j < group.length; j++) {
				const a = group[i];
				const b = group[j];
				const outcomesA = new Map<string, string>();
				for (const act of a.rule.actions ?? []) {
					for (const [lid, out] of getActionLightTargets(index, act)) outcomesA.set(lid, out);
				}
				const conflicts: string[] = [];
				for (const act of b.rule.actions ?? []) {
					for (const [lid, out] of getActionLightTargets(index, act)) {
						const other = outcomesA.get(lid);
						if (other && other !== out) {
							const lName = state.lights[lid]?.name ?? `Light ${lid}`;
							conflicts.push(`${lName} (${other} vs ${out})`);
						}
					}
				}
				if (conflicts.length > 0) {
					const refA = `rules/${a.id}`;
					const refB = `rules/${b.id}`;
					findings.push({
						id: `conflicting-rules:${refA}:${refB}`,
						check: 'conflicting-rules',
						severity: 'warn',
						title: `Conflicting rules: "${a.rule.name}" & "${b.rule.name}"`,
						detail: `Both share the same trigger conditions but set different outcomes on: ${conflicts.slice(0, 4).join('; ')}${conflicts.length > 4 ? ` (+${conflicts.length - 4} more)` : ''}.`,
						refs: [refA, refB]
					});
				}
			}
		}
	}

	// 8. expired-schedule (warn)
	for (const [id, sched] of Object.entries(state.schedules ?? {})) {
		const parsed = parseScheduleTime(sched.localtime ?? sched.time, now);
		if (parsed.isExpired) {
			findings.push({
				id: `expired-schedule:schedules/${id}`,
				check: 'expired-schedule',
				severity: 'warn',
				title: `Expired one-off schedule "${sched.name}"`,
				detail: `${parsed.description} is in the past but still stored on the bridge.`,
				refs: [`schedules/${id}`],
				quickFix: {
					label: 'Delete schedule',
					method: 'DELETE',
					path: `/schedules/${id}`
				}
			});
		} else if (sched.status === 'disabled' && parsed.kind === 'one-off') {
			findings.push({
				id: `expired-schedule:schedules/${id}:disabled`,
				check: 'expired-schedule',
				severity: 'warn',
				title: `Disabled one-off schedule "${sched.name}"`,
				detail: `Bridge disabled this schedule (${parsed.description}). It may have completed or errored.`,
				refs: [`schedules/${id}`],
				quickFix: {
					label: 'Delete schedule',
					method: 'DELETE',
					path: `/schedules/${id}`
				}
			});
		}
	}

	// 9. orphan-clip-sensor (info)
	for (const [id, sensor] of Object.entries(state.sensors ?? {})) {
		if (!isClipSensor(sensor)) continue;
		const key = `sensors/${id}`;
		const hasRef =
			(index.outgoing[key] ?? []).some((e) => e.kind === 'condition') ||
			(index.incoming[key] ?? []).some(
				(e) => e.kind === 'action' || e.kind === 'schedule' || e.kind === 'link'
			);
		if (!hasRef) {
			findings.push({
				id: `orphan-clip-sensor:${key}`,
				check: 'orphan-clip-sensor',
				severity: 'info',
				title: `Unused CLIP sensor "${sensor.name}"`,
				detail: `Not referenced by any rule, schedule, or resourcelink.`,
				refs: [key],
				quickFix: {
					label: 'Delete sensor',
					method: 'DELETE',
					path: `/sensors/${id}`
				}
			});
		}
	}

	// 10. unused-scene (info)
	for (const [id, scene] of Object.entries(state.scenes ?? {})) {
		if (scene.recycle) continue;
		const key = `scenes/${id}`;
		const incoming = index.incoming[key] ?? [];
		const isReferenced = incoming.some(
			(e) => e.kind === 'action' || e.kind === 'schedule' || e.kind === 'link' || e.kind === 'v2-target'
		);
		if (!isReferenced) {
			findings.push({
				id: `unused-scene:${key}`,
				check: 'unused-scene',
				severity: 'info',
				title: `Unreferenced scene "${scene.name}"`,
				detail: `Not recalled by any v1 rule, schedule, or resourcelink (may still be used manually or by v2 Hue app automations).`,
				refs: [key]
			});
		}
	}

	// 11. hot-rule (info)
	const fifteenMinMs = 15 * 60 * 1000;
	for (const [id, rule] of Object.entries(state.rules ?? {})) {
		const dt = parseHueTimestamp(rule.lasttriggered);
		const recent = dt !== null && now.getTime() - dt.getTime() <= fifteenMinMs && now.getTime() >= dt.getTime();
		const veryHigh = typeof rule.timestriggered === 'number' && rule.timestriggered >= 1000;
		if (recent || veryHigh) {
			const reasons: string[] = [];
			if (recent) reasons.push(`triggered at ${rule.lasttriggered}`);
			if (veryHigh) reasons.push(`triggered ${rule.timestriggered} times`);
			findings.push({
				id: `hot-rule:rules/${id}`,
				check: 'hot-rule',
				severity: 'info',
				title: `Frequently/recently active rule "${rule.name}"`,
				detail: reasons.join(', ') + '.',
				refs: [`rules/${id}`]
			});
		}
	}

	// 12. near-limit (warn)
	const caps = index.capabilities;
	if (caps) {
		const checks: Array<{ label: string; count: number; total?: number }> = [
			{ label: 'Lights', count: index.counts.lights, total: caps.lights?.total },
			{ label: 'Groups', count: index.counts.groups, total: caps.groups?.total },
			{ label: 'Scenes', count: index.counts.scenes, total: caps.scenes?.total },
			{ label: 'Schedules', count: index.counts.schedules, total: caps.schedules?.total },
			{ label: 'Rules', count: index.counts.rules, total: caps.rules?.total },
			{ label: 'Sensors', count: index.counts.sensors, total: caps.sensors?.total },
			{ label: 'Resourcelinks', count: index.counts.resourcelinks, total: caps.resourcelinks?.total }
		];
		for (const c of checks) {
			if (c.total && c.total > 0 && c.count / c.total >= 0.8) {
				const pct = Math.round((c.count / c.total) * 100);
				findings.push({
					id: `near-limit:${c.label.toLowerCase()}`,
					check: 'near-limit',
					severity: 'warn',
					title: `${c.label} near bridge limit (${pct}%)`,
					detail: `Using ${c.count} of ${c.total} available ${c.label.toLowerCase()}.`,
					refs: []
				});
			}
		}
	}

	// 13. stale-app (info)
	const oneYearMs = 365 * 24 * 60 * 60 * 1000;
	for (const [key, entry] of Object.entries(state.config?.whitelist ?? {})) {
		const lastUse = parseHueTimestamp(entry['last use date']);
		if (lastUse && now.getTime() - lastUse.getTime() > oneYearMs) {
			findings.push({
				id: `stale-app:apps/${key}`,
				check: 'stale-app',
				severity: 'info',
				title: `Stale app "${entry.name}"`,
				detail: `Last used on ${entry['last use date']} (over a year ago).`,
				refs: [`apps/${key}`]
			});
		}
	}

	// 14. device-health (info)
	for (const [id, light] of Object.entries(state.lights ?? {})) {
		if (light.state?.reachable === false) {
			findings.push({
				id: `device-health:lights/${id}`,
				check: 'device-health',
				severity: 'info',
				title: `Light "${light.name}" is unreachable`,
				detail: `The bridge currently reports reachable: false (may be switched off at the wall).`,
				refs: [`lights/${id}`]
			});
		}
	}
	for (const [id, sensor] of Object.entries(state.sensors ?? {})) {
		const battery = sensor.config?.battery;
		if (typeof battery === 'number' && battery < 20) {
			findings.push({
				id: `device-health:sensors/${id}:battery`,
				check: 'device-health',
				severity: 'info',
				title: `Sensor "${sensor.name}" low battery (${battery}%)`,
				detail: `Battery level is below 20%.`,
				refs: [`sensors/${id}`]
			});
		}
		if (sensor.config?.reachable === false && !isClipSensor(sensor)) {
			findings.push({
				id: `device-health:sensors/${id}:unreachable`,
				check: 'device-health',
				severity: 'info',
				title: `Sensor "${sensor.name}" is unreachable`,
				detail: `The bridge currently reports reachable: false.`,
				refs: [`sensors/${id}`]
			});
		}
	}

	findings.sort((a, b) => {
		const sDiff = CHECK_ORDER.indexOf(a.severity) - CHECK_ORDER.indexOf(b.severity);
		if (sDiff !== 0) return sDiff;
		return a.check.localeCompare(b.check) || a.title.localeCompare(b.title);
	});

	return findings;
}

export function findingsForRef(findings: Finding[], ref: string): Finding[] {
	return findings.filter((f) => f.refs.includes(ref));
}
