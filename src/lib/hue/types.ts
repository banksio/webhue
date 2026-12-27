export type ResourceType =
	| 'lights'
	| 'groups'
	| 'scenes'
	| 'schedules'
	| 'rules'
	| 'sensors'
	| 'resourcelinks';

export const RESOURCE_TYPES: ResourceType[] = [
	'lights',
	'groups',
	'scenes',
	'schedules',
	'rules',
	'sensors',
	'resourcelinks'
];

export type NodeKind = ResourceType | 'config' | 'apps' | 'v2';

export interface LightState {
	on: boolean;
	bri?: number;
	hue?: number;
	sat?: number;
	effect?: string;
	xy?: [number, number];
	ct?: number;
	alert?: string;
	colormode?: string;
	mode?: string;
	reachable?: boolean;
	[k: string]: unknown;
}

export interface Light {
	state: LightState;
	type: string;
	name: string;
	modelid?: string;
	manufacturername?: string;
	productname?: string;
	uniqueid?: string;
	swversion?: string;
	capabilities?: Record<string, unknown>;
	config?: Record<string, unknown>;
	[k: string]: unknown;
}

export interface GroupAction {
	on?: boolean;
	bri?: number;
	hue?: number;
	sat?: number;
	effect?: string;
	xy?: [number, number];
	ct?: number;
	alert?: string;
	colormode?: string;
	scene?: string;
	[k: string]: unknown;
}

export interface Group {
	name: string;
	lights: string[];
	sensors?: string[];
	type: string;
	state?: {
		all_on?: boolean;
		any_on?: boolean;
		[k: string]: unknown;
	};
	recycle?: boolean;
	class?: string;
	action?: GroupAction;
	[k: string]: unknown;
}

export interface SceneLightState {
	on?: boolean;
	bri?: number;
	hue?: number;
	sat?: number;
	xy?: [number, number];
	ct?: number;
	effect?: string;
	transitiontime?: number;
	[k: string]: unknown;
}

export interface Scene {
	name: string;
	type?: string;
	group?: string;
	lights?: string[];
	owner?: string;
	recycle?: boolean;
	locked?: boolean;
	appdata?: Record<string, unknown>;
	picture?: string;
	lastupdated?: string;
	version?: number;
	lightstates?: Record<string, SceneLightState>;
	[k: string]: unknown;
}

export interface ScheduleCommand {
	address: string;
	method: 'PUT' | 'POST' | 'DELETE' | string;
	body: Record<string, unknown>;
	[k: string]: unknown;
}

export interface Schedule {
	name: string;
	description?: string;
	command: ScheduleCommand;
	time?: string;
	localtime?: string;
	created?: string;
	status?: 'enabled' | 'disabled' | string;
	autodelete?: boolean;
	starttime?: string;
	recycle?: boolean;
	owner?: string;
	[k: string]: unknown;
}

export type RuleOperator =
	| 'eq'
	| 'gt'
	| 'lt'
	| 'dx'
	| 'ddx'
	| 'stable'
	| 'not stable'
	| 'in'
	| 'not in'
	| string;

export interface RuleCondition {
	address: string;
	operator: RuleOperator;
	value?: string;
	[k: string]: unknown;
}

export interface RuleAction {
	address: string;
	method: 'PUT' | 'POST' | 'DELETE' | string;
	body: Record<string, unknown>;
	[k: string]: unknown;
}

export interface Rule {
	name: string;
	owner?: string;
	created?: string;
	lasttriggered?: string;
	timestriggered?: number;
	status: 'enabled' | 'disabled' | 'resourcedeleted' | string;
	recycle?: boolean;
	conditions: RuleCondition[];
	actions: RuleAction[];
	[k: string]: unknown;
}

export interface Sensor {
	state?: Record<string, unknown>;
	config?: {
		on?: boolean;
		reachable?: boolean;
		battery?: number;
		alert?: string;
		configured?: boolean;
		sunriseoffset?: number;
		sunsetoffset?: number;
		[k: string]: unknown;
	};
	name: string;
	type: string;
	modelid?: string;
	manufacturername?: string;
	swversion?: string;
	uniqueid?: string;
	recycle?: boolean;
	owner?: string;
	[k: string]: unknown;
}

export interface ResourceLink {
	name: string;
	description?: string;
	type?: string;
	classid?: number;
	owner?: string;
	recycle?: boolean;
	links: string[];
	[k: string]: unknown;
}

export interface WhitelistEntry {
	'last use date'?: string;
	'create date'?: string;
	name: string;
	[k: string]: unknown;
}

export interface BridgeConfig {
	name: string;
	bridgeid?: string;
	mac?: string;
	ipaddress?: string;
	netmask?: string;
	gateway?: string;
	apiversion?: string;
	swversion?: string;
	modelid?: string;
	localtime?: string;
	UTC?: string;
	timezone?: string;
	linkbutton?: boolean;
	portalservices?: boolean;
	whitelist?: Record<string, WhitelistEntry>;
	[k: string]: unknown;
}

export interface Capabilities {
	lights?: { available?: number; total?: number };
	sensors?: {
		available?: number;
		total?: number;
		clip?: { available?: number; total?: number };
		zll?: { available?: number; total?: number };
		zgp?: { available?: number; total?: number };
	};
	groups?: { available?: number; total?: number };
	scenes?: { available?: number; total?: number; lightstates?: { available?: number; total?: number } };
	rules?: {
		available?: number;
		total?: number;
		conditions?: { available?: number; total?: number };
		actions?: { available?: number; total?: number };
	};
	schedules?: { available?: number; total?: number };
	resourcelinks?: { available?: number; total?: number };
	[k: string]: unknown;
}

export interface BridgeState {
	lights: Record<string, Light>;
	groups: Record<string, Group>;
	config: BridgeConfig;
	schedules: Record<string, Schedule>;
	scenes: Record<string, Scene>;
	rules: Record<string, Rule>;
	sensors: Record<string, Sensor>;
	resourcelinks: Record<string, ResourceLink>;
	[k: string]: unknown;
}

export interface HueErrorDetail {
	type: number;
	address: string;
	description: string;
}

export type HueResult =
	| { success: Record<string, unknown> }
	| { error: HueErrorDetail };

// Best-effort v2 API types for Hue app automations
export interface V2ResourceRef {
	rid: string;
	rtype: string;
}

export interface BehaviorInstance {
	id: string;
	id_v1?: string;
	type: 'behavior_instance';
	script_id: string;
	enabled: boolean;
	state?: Record<string, unknown>;
	configuration?: Record<string, unknown>;
	dependees?: Array<{
		target?: V2ResourceRef;
		level?: string;
		type?: string;
	}>;
	status?: string;
	last_error?: string;
	metadata?: { name?: string; [k: string]: unknown };
	[k: string]: unknown;
}

export interface BehaviorScript {
	id: string;
	type: 'behavior_script';
	description?: string;
	version?: string;
	metadata?: { name?: string; category?: string; [k: string]: unknown };
	[k: string]: unknown;
}

export interface V2SummaryResource {
	id: string;
	id_v1?: string;
	type: string;
	metadata?: { name?: string };
}

export type V2ProblemKind = 'cert-or-cors' | 'lna-blocked' | 'timeout' | 'http-error' | 'unavailable';

export interface V2Problem {
	kind: V2ProblemKind;
	message: string;
	status?: number;
}

export type V2BehaviorsResult =
	| {
			available: true;
			instances: BehaviorInstance[];
			scripts: BehaviorScript[];
			/** Maps v2 resource id (rid) -> v1 key like "groups/1" or "lights/5" */
			v2ToV1: Record<string, string>;
			/** Maps v2 resource id (rid) -> human display name */
			v2Names: Record<string, string>;
	  }
	| {
			available: false;
			problem: V2Problem;
	  };

export type ConnectionProblemKind =
	| 'lna-unsupported'
	| 'lna-denied-or-blocked'
	| 'unreachable'
	| 'timeout'
	| 'invalid-response';

export interface ConnectionProblem {
	kind: ConnectionProblemKind;
	message: string;
	detail?: string;
}
