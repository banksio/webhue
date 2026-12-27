import type { BridgeIndex } from './index.ts';
import { isClipSensor } from './index.ts';
import { describeCondition, describeLightEffect } from '../hue/describe.ts';
import { parseScheduleTime } from '../hue/schedule-time.ts';
import type { Rule, RuleAction, Schedule } from '../hue/types.ts';

export interface TraceStep {
	nodeKey: string;
	type: string;
	label: string;
	detail?: string;
}

export interface TraceCause {
	id: string;
	kind: 'rule' | 'schedule' | 'v2';
	/** Ordered from root trigger -> intermediate rules/CLIP sensors -> target -> light */
	steps: TraceStep[];
	/** Root node key (rule, schedule, or v2 behavior) responsible for the change */
	automationKey: string;
	automationName: string;
	status?: string;
	lasttriggered?: string;
	timestriggered?: number;
	effect: string;
	isOrphanOwner?: boolean;
	isLoop?: boolean;
	/** Numeric timestamp for sorting (most recent first) */
	sortTime: number;
}

function parseTimestamp(value: string | undefined): number {
	if (!value || value === 'none' || value === 'unknown') return 0;
	const iso = value.endsWith('Z') ? value : `${value}Z`;
	const t = Date.parse(iso);
	return Number.isNaN(t) ? 0 : t;
}

function getTargetKeysForLight(index: BridgeIndex, lightId: string): {
	targets: Set<string>;
	groupIds: Set<string>;
	sceneIds: Set<string>;
} {
	const targets = new Set<string>([`lights/${lightId}`, 'groups/0']);
	const groupIds = new Set<string>(['0']);
	const sceneIds = new Set<string>();

	for (const [gid, group] of Object.entries(index.state.groups ?? {})) {
		if (group.lights?.includes(lightId)) {
			targets.add(`groups/${gid}`);
			groupIds.add(gid);
		}
	}

	for (const [sid, scene] of Object.entries(index.state.scenes ?? {})) {
		const includesLight =
			scene.lights?.includes(lightId) ||
			Boolean(scene.lightstates && lightId in scene.lightstates) ||
			(scene.group !== undefined && groupIds.has(scene.group));
		if (includesLight) {
			targets.add(`scenes/${sid}`);
			sceneIds.add(sid);
		}
	}

	return { targets, groupIds, sceneIds };
}

/**
 * Recursively collects upstream trigger paths leading into a rule.
 */
function walkUpstreamTriggers(
	index: BridgeIndex,
	ruleKey: string,
	visitedRules: Set<string>,
	depth = 0
): Array<{ steps: TraceStep[]; isLoop: boolean }> {
	if (depth > 6) {
		return [{ steps: [{ nodeKey: ruleKey, type: 'rules', label: index.nodes[ruleKey]?.label ?? ruleKey, detail: '(max depth reached)' }], isLoop: false }];
	}
	const ruleId = ruleKey.slice('rules/'.length);
	const rule = index.state.rules[ruleId];
	if (!rule) return [];

	const condEdges = (index.incoming[ruleKey] ?? []).filter((e) => e.kind === 'condition');
	if (condEdges.length === 0) {
		return [{ steps: [{ nodeKey: ruleKey, type: 'rules', label: rule.name, detail: 'no conditions' }], isLoop: false }];
	}

	// Prefer non-localtime physical/CLIP conditions as upstream chains; keep localtime as detail.
	const physicalConds = condEdges.filter((e) => e.from !== 'config/localtime');
	const chosen = physicalConds.length > 0 ? physicalConds : condEdges;

	const paths: Array<{ steps: TraceStep[]; isLoop: boolean }> = [];
	for (const ce of chosen) {
		const srcNode = index.nodes[ce.from];
		const condText = ce.raw ? describeCondition(ce.raw as Rule['conditions'][number], index.state) : (ce.detail ?? ce.label);
		const step: TraceStep = {
			nodeKey: ce.from,
			type: srcNode?.type ?? 'sensors',
			label: srcNode?.label ?? ce.from,
			detail: condText
		};

		const isClip = ce.from.startsWith('sensors/') && isClipSensor(index.state.sensors[ce.from.slice('sensors/'.length)]);
		if (isClip) {
			const writers = (index.incoming[ce.from] ?? []).filter(
				(e) => e.kind === 'action' || e.kind === 'schedule'
			);
			if (writers.length > 0) {
				for (const writer of writers) {
					if (writer.from.startsWith('rules/')) {
						if (visitedRules.has(writer.from)) {
							paths.push({
								steps: [
									{
										nodeKey: writer.from,
										type: 'rules',
										label: index.nodes[writer.from]?.label ?? writer.from,
										detail: 'loop detected'
									},
									step
								],
								isLoop: true
							});
						} else {
							const nextVisited = new Set(visitedRules);
							nextVisited.add(writer.from);
							const upstream = walkUpstreamTriggers(index, writer.from, nextVisited, depth + 1);
							for (const u of upstream) {
								paths.push({
									steps: [
										...u.steps,
										{
											nodeKey: writer.from,
											type: 'rules',
											label: index.nodes[writer.from]?.label ?? writer.from,
											detail: `writes ${srcNode?.label ?? ce.from}`
										},
										step
									],
									isLoop: u.isLoop
								});
							}
						}
					} else {
						// Schedule writing the CLIP sensor
						const schedId = writer.from.slice('schedules/'.length);
						const sched = index.state.schedules[schedId];
						const t = parseScheduleTime(sched?.localtime ?? sched?.time);
						paths.push({
							steps: [
								{
									nodeKey: writer.from,
									type: 'schedules',
									label: sched?.name ?? writer.from,
									detail: t.description
								},
								step
							],
							isLoop: false
						});
					}
				}
				continue;
			}
		}

		paths.push({ steps: [step], isLoop: false });
	}

	return paths.length > 0 ? paths : [{ steps: [], isLoop: false }];
}

/**
 * Answers "Why did this light change?" by walking reverse edges from the light
 * through groups, scenes, rules, schedules, upstream CLIP sensors, and best-effort
 * v2 Hue app automations. Results are sorted by most-recent trigger first.
 */
export function traceLight(index: BridgeIndex, lightId: string): TraceCause[] {
	const light = index.state.lights[lightId];
	if (!light) return [];

	const { targets } = getTargetKeysForLight(index, lightId);
	const causes: TraceCause[] = [];
	const seenIds = new Set<string>();
	const whitelist = index.state.config?.whitelist ?? {};

	const lightStep: TraceStep = {
		nodeKey: `lights/${lightId}`,
		type: 'lights',
		label: light.name
	};

	// Check every edge targeting any node affecting this light
	for (const edge of index.edges) {
		if (edge.kind !== 'action' && edge.kind !== 'schedule' && edge.kind !== 'v2-target') continue;
		if (!targets.has(edge.to)) continue;

		// Skip duplicate direct group/action edge when a viaScene edge exists for the same action object
		if (
			edge.kind === 'action' &&
			!edge.viaScene &&
			edge.raw &&
			typeof (edge.raw as RuleAction).body?.scene === 'string'
		) {
			continue;
		}
		if (
			edge.kind === 'schedule' &&
			!edge.viaScene &&
			edge.raw &&
			typeof (edge.raw as Schedule['command']).body?.scene === 'string'
		) {
			continue;
		}

		if (edge.kind === 'action' && edge.from.startsWith('rules/')) {
			const ruleId = edge.from.slice('rules/'.length);
			const rule = index.state.rules[ruleId];
			if (!rule) continue;
			const action = edge.raw as RuleAction | undefined;
			const effect = describeLightEffect(action?.body, index.state, lightId);
			const targetNode = index.nodes[edge.to];
			const tailSteps: TraceStep[] =
				edge.to === `lights/${lightId}`
					? [lightStep]
					: [
							{
								nodeKey: edge.to,
								type: targetNode?.type ?? 'groups',
								label: targetNode?.label ?? edge.to,
								detail: effect
							},
							lightStep
						];

			const visited = new Set<string>([edge.from]);
			const upstreams = walkUpstreamTriggers(index, edge.from, visited);
			const isOrphanOwner = Boolean(rule.owner && !(rule.owner in whitelist));

			for (const u of upstreams) {
				const ruleStep: TraceStep = {
					nodeKey: edge.from,
					type: 'rules',
					label: rule.name,
					detail: rule.status
				};
				const steps = [...u.steps, ruleStep, ...tailSteps];
				const sig = steps.map((s) => s.nodeKey).join('>') + '|' + effect;
				if (seenIds.has(sig)) continue;
				seenIds.add(sig);
				causes.push({
					id: sig,
					kind: 'rule',
					steps,
					automationKey: edge.from,
					automationName: rule.name,
					status: rule.status,
					lasttriggered: rule.lasttriggered,
					timestriggered: rule.timestriggered,
					effect,
					isOrphanOwner,
					isLoop: u.isLoop,
					sortTime: parseTimestamp(rule.lasttriggered)
				});
			}
		} else if (edge.kind === 'schedule' && edge.from.startsWith('schedules/')) {
			const schedId = edge.from.slice('schedules/'.length);
			const sched = index.state.schedules[schedId];
			if (!sched) continue;
			const cmd = edge.raw as Schedule['command'] | undefined;
			const effect = describeLightEffect(cmd?.body, index.state, lightId);
			const t = parseScheduleTime(sched.localtime ?? sched.time);
			const targetNode = index.nodes[edge.to];
			const tailSteps: TraceStep[] =
				edge.to === `lights/${lightId}`
					? [lightStep]
					: [
							{
								nodeKey: edge.to,
								type: targetNode?.type ?? 'groups',
								label: targetNode?.label ?? edge.to,
								detail: effect
							},
							lightStep
						];
			const steps: TraceStep[] = [
				{
					nodeKey: edge.from,
					type: 'schedules',
					label: sched.name,
					detail: t.description
				},
				...tailSteps
			];
			const sig = steps.map((s) => s.nodeKey).join('>') + '|' + effect;
			if (seenIds.has(sig)) continue;
			seenIds.add(sig);
			causes.push({
				id: sig,
				kind: 'schedule',
				steps,
				automationKey: edge.from,
				automationName: sched.name,
				status: sched.status,
				effect,
				isOrphanOwner: Boolean(sched.owner && !(sched.owner in whitelist)),
				sortTime: 0
			});
		} else if (edge.kind === 'v2-target' && edge.from.startsWith('v2/')) {
			const v2Node = index.nodes[edge.from];
			if (!v2Node) continue;
			const targetNode = index.nodes[edge.to];
			const tailSteps: TraceStep[] =
				edge.to === `lights/${lightId}`
					? [lightStep]
					: [
							{
								nodeKey: edge.to,
								type: targetNode?.type ?? 'groups',
								label: targetNode?.label ?? edge.to
							},
							lightStep
						];
			const steps: TraceStep[] = [
				{
					nodeKey: edge.from,
					type: 'v2',
					label: v2Node.label,
					detail: `Hue app automation (v2) · ${v2Node.sublabel ?? 'behavior'}`
				},
				...tailSteps
			];
			const sig = steps.map((s) => s.nodeKey).join('>');
			if (seenIds.has(sig)) continue;
			seenIds.add(sig);
			causes.push({
				id: sig,
				kind: 'v2',
				steps,
				automationKey: edge.from,
				automationName: v2Node.label,
				status: v2Node.status,
				effect: 'Hue app automation (v2, best-effort)',
				sortTime: 0
			});
		}
	}

	causes.sort((a, b) => {
		// Rules with recent lasttriggered come first, then enabled schedules/v2, then disabled.
		if (b.sortTime !== a.sortTime) return b.sortTime - a.sortTime;
		const enabledA = a.status === 'enabled' ? 1 : 0;
		const enabledB = b.status === 'enabled' ? 1 : 0;
		if (enabledB !== enabledA) return enabledB - enabledA;
		return a.automationName.localeCompare(b.automationName);
	});

	return causes;
}
