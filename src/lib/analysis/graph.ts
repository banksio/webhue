import dagre from '@dagrejs/dagre';
import type { Edge, Node } from '@xyflow/svelte';
import type { BridgeIndex, EdgeKind, IndexNode } from './index.ts';
import type { NodeKind } from '../hue/types.ts';

export interface GraphOptions {
	/** Focus node key for N-hop neighborhood */
	focusKey?: string;
	/** Max hops from focusKey (default 2) */
	hops?: number;
	/** Allowed node types; if omitted, defaults apply */
	types?: Set<NodeKind>;
	hideMembers?: boolean;
	hideOwners?: boolean;
	hideLights?: boolean;
	/** Optional set of node keys that have findings, for badge styling */
	findingCounts?: Record<string, { error: number; warn: number; info: number }>;
	/** Limit edges/nodes for huge bridges if needed */
	maxNodes?: number;
}

export interface HueGraphNodeData extends Record<string, unknown> {
	nodeKey: string;
	kind: NodeKind;
	label: string;
	sublabel?: string;
	status?: string;
	missing?: boolean;
	isFocus?: boolean;
	errors: number;
	warns: number;
	infos: number;
}

export type HueFlowNode = Node<HueGraphNodeData, 'hueNode'>;
export type HueFlowEdge = Edge;

const NODE_WIDTH = 192;
const NODE_HEIGHT = 54;

const EDGE_COLORS: Record<EdgeKind, string> = {
	condition: '#f59e0b',
	action: '#3b82f6',
	schedule: '#8b5cf6',
	member: '#64748b',
	scene: '#14b8a6',
	link: '#6366f1',
	owner: '#94a3b8',
	'v2-target': '#ec4899'
};

export function collectNeighborhood(
	index: BridgeIndex,
	focusKey: string,
	hops: number,
	allowedEdge: (kind: EdgeKind) => boolean
): Set<string> {
	const visited = new Set<string>([focusKey]);
	let frontier = [focusKey];
	for (let step = 0; step < hops; step++) {
		const next: string[] = [];
		for (const key of frontier) {
			for (const e of index.outgoing[key] ?? []) {
				if (!allowedEdge(e.kind)) continue;
				if (!visited.has(e.to)) {
					visited.add(e.to);
					next.push(e.to);
				}
			}
			for (const e of index.incoming[key] ?? []) {
				if (!allowedEdge(e.kind)) continue;
				if (!visited.has(e.from)) {
					visited.add(e.from);
					next.push(e.from);
				}
			}
		}
		frontier = next;
		if (frontier.length === 0) break;
	}
	return visited;
}

export function buildGraph(
	index: BridgeIndex,
	opts: GraphOptions = {}
): { nodes: HueFlowNode[]; edges: HueFlowEdge[]; truncated: boolean } {
	const hideMembers = opts.hideMembers ?? true;
	const hideOwners = opts.hideOwners ?? true;
	const hideLights = opts.hideLights ?? false;
	const hops = opts.hops ?? 2;
	const maxNodes = opts.maxNodes ?? 200;

	const edgeAllowed = (kind: EdgeKind): boolean => {
		if (hideMembers && kind === 'member') return false;
		if (hideOwners && kind === 'owner') return false;
		return true;
	};

	const nodeAllowed = (node: IndexNode): boolean => {
		if (hideLights && node.type === 'lights') return false;
		if (hideOwners && node.type === 'apps' && node.key !== opts.focusKey) return false;
		if (opts.types && !opts.types.has(node.type) && node.key !== opts.focusKey) return false;
		return true;
	};

	let candidateKeys: Set<string>;
	if (opts.focusKey && index.nodes[opts.focusKey]) {
		candidateKeys = collectNeighborhood(index, opts.focusKey, hops, edgeAllowed);
	} else {
		// Pick all nodes participating in active automation/graph edges first
		candidateKeys = new Set<string>();
		for (const e of index.edges) {
			if (!edgeAllowed(e.kind)) continue;
			const a = index.nodes[e.from];
			const b = index.nodes[e.to];
			if (a && nodeAllowed(a)) candidateKeys.add(e.from);
			if (b && nodeAllowed(b)) candidateKeys.add(e.to);
		}
		// Include orphaned scenes/rules/schedules if explicitly filtered in
		for (const node of Object.values(index.nodes)) {
			if (nodeAllowed(node) && (node.type === 'rules' || node.type === 'schedules')) {
				candidateKeys.add(node.key);
			}
		}
	}

	const selectedKeys = new Set<string>();
	let truncated = false;
	for (const k of candidateKeys) {
		const n = index.nodes[k];
		if (!n || !nodeAllowed(n)) continue;
		if (selectedKeys.size >= maxNodes && k !== opts.focusKey) {
			truncated = true;
			continue;
		}
		selectedKeys.add(k);
	}

	const filteredEdges = index.edges.filter(
		(e) => edgeAllowed(e.kind) && selectedKeys.has(e.from) && selectedKeys.has(e.to)
	);

	// Dagre left-to-right layout: Triggers -> Rules/Schedules -> Targets
	const g = new dagre.graphlib.Graph();
	g.setDefaultEdgeLabel(() => ({}));
	g.setGraph({
		rankdir: 'LR',
		nodesep: 28,
		ranksep: 72,
		marginx: 24,
		marginy: 24
	});

	for (const key of selectedKeys) {
		g.setNode(key, { width: NODE_WIDTH, height: NODE_HEIGHT });
	}
	for (const e of filteredEdges) {
		g.setEdge(e.from, e.to);
	}

	dagre.layout(g);

	const nodes: HueFlowNode[] = [];
	for (const key of selectedKeys) {
		const n = index.nodes[key];
		const pos = g.node(key);
		const fc = opts.findingCounts?.[key];
		nodes.push({
			id: key,
			type: 'hueNode',
			position: {
				x: (pos?.x ?? 0) - NODE_WIDTH / 2,
				y: (pos?.y ?? 0) - NODE_HEIGHT / 2
			},
			data: {
				nodeKey: key,
				kind: n.type,
				label: n.label,
				sublabel: n.sublabel ?? `${n.type}/${n.id}`,
				status: n.status,
				missing: n.missing,
				isFocus: key === opts.focusKey,
				errors: fc?.error ?? 0,
				warns: fc?.warn ?? 0,
				infos: fc?.info ?? 0
			}
		});
	}

	const edges: HueFlowEdge[] = filteredEdges.map((e) => ({
		id: e.id,
		source: e.from,
		target: e.to,
		label: e.label,
		type: 'smoothstep',
		animated: e.kind === 'condition' && index.nodes[e.to]?.status === 'enabled',
		style: `stroke: ${EDGE_COLORS[e.kind] ?? '#64748b'}; stroke-width: ${e.kind === 'member' || e.kind === 'owner' ? 1.2 : 1.8};${e.kind === 'owner' || e.kind === 'link' ? ' stroke-dasharray: 4 3;' : ''}`
	}));

	return { nodes, edges, truncated };
}
