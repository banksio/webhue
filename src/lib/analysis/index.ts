import type {
	BridgeState,
	Capabilities,
	NodeKind,
	ResourceType,
	Rule,
	Schedule,
	V2BehaviorsResult
} from '../hue/types.ts';
import { RESOURCE_TYPES } from '../hue/types.ts';
import { parseAddress } from '../hue/address.ts';

export type EdgeKind =
	| 'condition'
	| 'action'
	| 'schedule'
	| 'member'
	| 'scene'
	| 'link'
	| 'owner'
	| 'v2-target';

export interface IndexNode {
	key: string;
	type: NodeKind;
	id: string;
	label: string;
	sublabel?: string;
	missing?: boolean;
	status?: string;
	owner?: string;
	lasttriggered?: string;
	timestriggered?: number;
	raw?: unknown;
}

export interface IndexEdge {
	id: string;
	kind: EdgeKind;
	from: string;
	to: string;
	label?: string;
	/** Optional detail such as attribute path or action summary */
	detail?: string;
	/** True when an action edge came from body.scene */
	viaScene?: boolean;
	raw?: unknown;
}

export interface BridgeIndex {
	state: BridgeState;
	capabilities?: Capabilities;
	behaviors?: V2BehaviorsResult;
	nodes: Record<string, IndexNode>;
	edges: IndexEdge[];
	outgoing: Record<string, IndexEdge[]>;
	incoming: Record<string, IndexEdge[]>;
	/** Map of raw whitelist key -> stable pseudonym (app-1, app-2, ...) */
	appPseudonyms: Record<string, string>;
	/** Map of raw whitelist key -> friendly label */
	appLabels: Record<string, string>;
	/** Map of pseudonym -> raw whitelist key */
	pseudonymToKey: Record<string, string>;
	counts: Record<ResourceType, number>;
}

function ensureNode(
	nodes: Record<string, IndexNode>,
	key: string,
	type: NodeKind,
	id: string,
	label?: string
): IndexNode {
	const existing = nodes[key];
	if (existing) return existing;
	const node: IndexNode = {
		key,
		type,
		id,
		label: label ?? `${type.replace(/s$/, '')} ${id}`,
		missing: true
	};
	nodes[key] = node;
	return node;
}

function addEdge(
	edges: IndexEdge[],
	outgoing: Record<string, IndexEdge[]>,
	incoming: Record<string, IndexEdge[]>,
	edge: Omit<IndexEdge, 'id'>
): void {
	const id = `${edge.kind}:${edge.from}->${edge.to}:${edges.length}`;
	const full: IndexEdge = { id, ...edge };
	edges.push(full);
	(outgoing[edge.from] ??= []).push(full);
	(incoming[edge.to] ??= []).push(full);
}

export function buildIndex(
	state: BridgeState,
	capabilities?: Capabilities,
	behaviors?: V2BehaviorsResult
): BridgeIndex {
	const nodes: Record<string, IndexNode> = {};
	const edges: IndexEdge[] = [];
	const outgoing: Record<string, IndexEdge[]> = {};
	const incoming: Record<string, IndexEdge[]> = {};

	const appPseudonyms: Record<string, string> = {};
	const appLabels: Record<string, string> = {};
	const pseudonymToKey: Record<string, string> = {};

	// 1. Register whitelist apps
	const whitelist = state.config?.whitelist ?? {};
	const whitelistKeys = Object.keys(whitelist).sort();
	whitelistKeys.forEach((rawKey, i) => {
		const entry = whitelist[rawKey];
		const pseudo = rawKey.match(/^app-\d+$/) ? rawKey : `app-${i + 1}`;
		const label = entry?.name || pseudo;
		appPseudonyms[rawKey] = pseudo;
		appLabels[rawKey] = label;
		pseudonymToKey[pseudo] = rawKey;
		nodes[`apps/${rawKey}`] = {
			key: `apps/${rawKey}`,
			type: 'apps',
			id: rawKey,
			label,
			sublabel: pseudo,
			raw: entry
		};
	});

	// Helper to ensure an app node exists for .owner fields (even if orphaned!)
	const registerOwner = (ownerKey: string | undefined, resourceNodeKey: string) => {
		if (!ownerKey) return;
		const appKey = `apps/${ownerKey}`;
		if (!nodes[appKey]) {
			const pseudo = appPseudonyms[ownerKey] ?? (ownerKey.match(/^app-\d+$/) ? ownerKey : `orphan-${ownerKey.slice(0, 6)}`);
			nodes[appKey] = {
				key: appKey,
				type: 'apps',
				id: ownerKey,
				label: `Deleted app (${pseudo})`,
				sublabel: 'not in whitelist',
				missing: true
			};
		}
		addEdge(edges, outgoing, incoming, {
			kind: 'owner',
			from: appKey,
			to: resourceNodeKey,
			label: 'owns'
		});
	};

	// 2. Synthesize group 0 ("All lights")
	const allLightIds = Object.keys(state.lights ?? {});
	nodes['groups/0'] = {
		key: 'groups/0',
		type: 'groups',
		id: '0',
		label: 'All lights',
		sublabel: 'Implicit group 0',
		raw: {
			name: 'All lights',
			lights: allLightIds,
			type: 'LightGroup'
		}
	};

	// 3. Register pseudo config/localtime node
	nodes['config/localtime'] = {
		key: 'config/localtime',
		type: 'config',
		id: 'localtime',
		label: 'Local time',
		sublabel: state.config?.localtime ?? 'bridge clock'
	};

	const counts: Record<ResourceType, number> = {
		lights: 0,
		groups: 0,
		scenes: 0,
		schedules: 0,
		rules: 0,
		sensors: 0,
		resourcelinks: 0
	};

	// 4. Register all existing v1 resource nodes
	for (const type of RESOURCE_TYPES) {
		const bucket = state[type] as Record<string, { name?: string; status?: string; owner?: string; type?: string; lasttriggered?: string; timestriggered?: number }> | undefined;
		if (!bucket) continue;
		const ids = Object.keys(bucket);
		counts[type] = ids.length;
		for (const id of ids) {
			const item = bucket[id];
			const key = `${type}/${id}`;
			nodes[key] = {
				key,
				type,
				id,
				label: item?.name || `${type.slice(0, -1)} ${id}`,
				sublabel: item?.type,
				status: item?.status,
				owner: item?.owner,
				lasttriggered: item?.lasttriggered,
				timestriggered: item?.timestriggered,
				raw: item
			};
		}
	}

	// 5. Group membership edges (including group 0 -> every light)
	for (const lightId of allLightIds) {
		addEdge(edges, outgoing, incoming, {
			kind: 'member',
			from: 'groups/0',
			to: `lights/${lightId}`,
			label: 'contains'
		});
	}
	for (const [groupId, group] of Object.entries(state.groups ?? {})) {
		const gKey = `groups/${groupId}`;
		for (const lightId of group.lights ?? []) {
			const lKey = `lights/${lightId}`;
			ensureNode(nodes, lKey, 'lights', lightId, `Light ${lightId} (missing)`);
			addEdge(edges, outgoing, incoming, {
				kind: 'member',
				from: gKey,
				to: lKey,
				label: 'contains'
			});
		}
		for (const sensorId of group.sensors ?? []) {
			const sKey = `sensors/${sensorId}`;
			ensureNode(nodes, sKey, 'sensors', sensorId, `Sensor ${sensorId} (missing)`);
			addEdge(edges, outgoing, incoming, {
				kind: 'member',
				from: gKey,
				to: sKey,
				label: 'contains'
			});
		}
	}

	// 6. Scene edges (scene -> group, scene -> lights) & ownership
	for (const [sceneId, scene] of Object.entries(state.scenes ?? {})) {
		const scKey = `scenes/${sceneId}`;
		if (scene.group !== undefined && scene.group !== null) {
			const gKey = `groups/${scene.group}`;
			ensureNode(nodes, gKey, 'groups', scene.group, `Group ${scene.group} (missing)`);
			addEdge(edges, outgoing, incoming, {
				kind: 'scene',
				from: scKey,
				to: gKey,
				label: 'group'
			});
		}
		const lightIds = new Set<string>(scene.lights ?? []);
		if (scene.lightstates) {
			for (const lid of Object.keys(scene.lightstates)) lightIds.add(lid);
		}
		for (const lightId of lightIds) {
			const lKey = `lights/${lightId}`;
			ensureNode(nodes, lKey, 'lights', lightId, `Light ${lightId} (missing)`);
			addEdge(edges, outgoing, incoming, {
				kind: 'scene',
				from: scKey,
				to: lKey,
				label: 'sets light'
			});
		}
		registerOwner(scene.owner, scKey);
	}

	// 7. Rule edges (conditions, actions, body.scene) & ownership
	for (const [ruleId, rule] of Object.entries(state.rules ?? {}) as Array<[string, Rule]>) {
		const rKey = `rules/${ruleId}`;
		for (const cond of rule.conditions ?? []) {
			const parsed = parseAddress(cond.address);
			if (!parsed) continue;
			const targetKey = parsed.nodeKey;
			ensureNode(nodes, targetKey, parsed.type, parsed.id);
			addEdge(edges, outgoing, incoming, {
				kind: 'condition',
				from: targetKey,
				to: rKey,
				label: cond.operator,
				detail: `${parsed.path.join('/')} ${cond.operator}${cond.value !== undefined ? ` ${cond.value}` : ''}`.trim(),
				raw: cond
			});
		}
		for (const action of rule.actions ?? []) {
			const parsed = parseAddress(action.address);
			if (parsed) {
				const targetKey = parsed.nodeKey;
				ensureNode(nodes, targetKey, parsed.type, parsed.id);
				addEdge(edges, outgoing, incoming, {
					kind: 'action',
					from: rKey,
					to: targetKey,
					label: action.method,
					detail: parsed.path.join('/'),
					raw: action
				});
			}
			if (action.body && typeof action.body.scene === 'string') {
				const scKey = `scenes/${action.body.scene}`;
				ensureNode(nodes, scKey, 'scenes', action.body.scene, `Scene ${action.body.scene} (missing)`);
				addEdge(edges, outgoing, incoming, {
					kind: 'action',
					from: rKey,
					to: scKey,
					label: 'recall',
					viaScene: true,
					raw: action
				});
			}
		}
		registerOwner(rule.owner, rKey);
	}

	// 8. Schedule edges & ownership
	for (const [schedId, sched] of Object.entries(state.schedules ?? {}) as Array<[string, Schedule]>) {
		const sKey = `schedules/${schedId}`;
		const cmd = sched.command;
		if (cmd) {
			const parsed = parseAddress(cmd.address);
			if (parsed) {
				const targetKey = parsed.nodeKey;
				ensureNode(nodes, targetKey, parsed.type, parsed.id);
				addEdge(edges, outgoing, incoming, {
					kind: 'schedule',
					from: sKey,
					to: targetKey,
					label: cmd.method,
					detail: parsed.path.join('/'),
					raw: cmd
				});
			}
			if (cmd.body && typeof cmd.body.scene === 'string') {
				const scKey = `scenes/${cmd.body.scene}`;
				ensureNode(nodes, scKey, 'scenes', cmd.body.scene, `Scene ${cmd.body.scene} (missing)`);
				addEdge(edges, outgoing, incoming, {
					kind: 'schedule',
					from: sKey,
					to: scKey,
					label: 'recall',
					viaScene: true,
					raw: cmd
				});
			}
		}
		registerOwner(sched.owner, sKey);
	}

	// 9. Sensor ownership
	for (const [sensorId, sensor] of Object.entries(state.sensors ?? {})) {
		registerOwner(sensor.owner, `sensors/${sensorId}`);
	}

	// 10. Resourcelink edges & ownership
	for (const [rlId, rl] of Object.entries(state.resourcelinks ?? {})) {
		const rlKey = `resourcelinks/${rlId}`;
		for (const link of rl.links ?? []) {
			const parsed = parseAddress(link);
			if (!parsed) continue;
			const targetKey = parsed.nodeKey;
			ensureNode(nodes, targetKey, parsed.type, parsed.id);
			addEdge(edges, outgoing, incoming, {
				kind: 'link',
				from: rlKey,
				to: targetKey,
				label: 'links'
			});
		}
		registerOwner(rl.owner, rlKey);
	}

	// 11. Best-effort v2 behavior instances
	if (behaviors?.available) {
		const scriptMap = new Map(behaviors.scripts.map((s) => [s.id, s]));
		for (const inst of behaviors.instances) {
			const script = scriptMap.get(inst.script_id);
			const v2Key = `v2/${inst.id}`;
			nodes[v2Key] = {
				key: v2Key,
				type: 'v2',
				id: inst.id,
				label: inst.metadata?.name || script?.metadata?.name || 'Hue app automation',
				sublabel: script?.metadata?.name ?? inst.script_id,
				status: inst.enabled ? 'enabled' : 'disabled',
				raw: inst
			};
			const referencedRids = collectRids(inst.configuration);
			for (const rid of referencedRids) {
				const mappedV1 = behaviors.v2ToV1[rid];
				if (mappedV1 && nodes[mappedV1]) {
					addEdge(edges, outgoing, incoming, {
						kind: 'v2-target',
						from: v2Key,
						to: mappedV1,
						label: 'v2 automation'
					});
				}
			}
		}
	}

	return {
		state,
		capabilities,
		behaviors,
		nodes,
		edges,
		outgoing,
		incoming,
		appPseudonyms,
		appLabels,
		pseudonymToKey,
		counts
	};
}

/** Recursively gathers `rid` strings from a v2 behavior_instance configuration object. */
export function collectRids(value: unknown, out: Set<string> = new Set()): Set<string> {
	if (!value || typeof value !== 'object') return out;
	if (Array.isArray(value)) {
		for (const item of value) collectRids(item, out);
		return out;
	}
	const obj = value as Record<string, unknown>;
	if (typeof obj.rid === 'string' && typeof obj.rtype === 'string') {
		out.add(obj.rid);
	}
	for (const v of Object.values(obj)) {
		collectRids(v, out);
	}
	return out;
}

export function isClipSensor(sensor: { type?: string } | undefined): boolean {
	return Boolean(sensor?.type && sensor.type.toUpperCase().startsWith('CLIP'));
}

export function getAppDisplayName(index: BridgeIndex, ownerKey: string | undefined): string {
	if (!ownerKey) return 'Unknown';
	if (index.appLabels[ownerKey]) return index.appLabels[ownerKey];
	const node = index.nodes[`apps/${ownerKey}`];
	return node?.label ?? `Deleted (${ownerKey.slice(0, 6)})`;
}
