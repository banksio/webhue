import type { NodeKind } from '#lib/hue/types.ts';

export function parseHueDate(value: string | undefined | null): Date | null {
	if (!value || value === 'none' || value === 'unknown') return null;
	const iso = value.endsWith('Z') ? value : `${value}Z`;
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? null : d;
}

export function formatRelativeTime(value: string | Date | undefined | null, now = Date.now()): string {
	const d = value instanceof Date ? value : parseHueDate(value);
	if (!d) return 'never';
	const diffSec = Math.round((now - d.getTime()) / 1000);
	const abs = Math.abs(diffSec);
	const suffix = diffSec >= 0 ? 'ago' : 'from now';
	if (abs < 5) return 'just now';
	if (abs < 60) return `${abs}s ${suffix}`;
	const min = Math.floor(abs / 60);
	if (min < 60) return `${min}m ${suffix}`;
	const hr = Math.floor(min / 60);
	if (hr < 24) return `${hr}h ${suffix}`;
	const day = Math.floor(hr / 24);
	if (day < 30) return `${day}d ${suffix}`;
	const mo = Math.floor(day / 30);
	if (mo < 12) return `${mo}mo ${suffix}`;
	const yr = Math.floor(day / 365);
	return `${yr}y ${suffix}`;
}

export function formatAbsoluteTime(value: string | Date | undefined | null): string {
	const d = value instanceof Date ? value : parseHueDate(value);
	if (!d) return 'never';
	return d.toISOString().replace('T', ' ').slice(0, 19);
}

export function nodeTypeColor(kind: NodeKind): {
	badge: string;
	border: string;
	dot: string;
	label: string;
} {
	switch (kind) {
		case 'lights':
			return {
				badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
				border: 'border-amber-500/50',
				dot: 'bg-amber-500',
				label: 'Light'
			};
		case 'groups':
			return {
				badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
				border: 'border-sky-500/50',
				dot: 'bg-sky-500',
				label: 'Group'
			};
		case 'scenes':
			return {
				badge: 'bg-teal-500/15 text-teal-700 dark:text-teal-300',
				border: 'border-teal-500/50',
				dot: 'bg-teal-500',
				label: 'Scene'
			};
		case 'schedules':
			return {
				badge: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
				border: 'border-violet-500/50',
				dot: 'bg-violet-500',
				label: 'Schedule'
			};
		case 'rules':
			return {
				badge: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
				border: 'border-blue-500/50',
				dot: 'bg-blue-500',
				label: 'Rule'
			};
		case 'sensors':
			return {
				badge: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
				border: 'border-orange-500/50',
				dot: 'bg-orange-500',
				label: 'Sensor'
			};
		case 'resourcelinks':
			return {
				badge: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
				border: 'border-indigo-500/50',
				dot: 'bg-indigo-500',
				label: 'Link'
			};
		case 'apps':
			return {
				badge: 'bg-zinc-500/15 text-zinc-700 dark:text-zinc-300',
				border: 'border-zinc-500/50',
				dot: 'bg-zinc-500',
				label: 'App'
			};
		case 'v2':
			return {
				badge: 'bg-pink-500/15 text-pink-700 dark:text-pink-300',
				border: 'border-pink-500/50',
				dot: 'bg-pink-500',
				label: 'v2 Auto'
			};
		case 'config':
		default:
			return {
				badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
				border: 'border-emerald-500/50',
				dot: 'bg-emerald-500',
				label: 'Clock'
			};
	}
}

export function nodeHref(key: string): string {
	const idx = key.indexOf('/');
	if (idx === -1) return `#/${key}`;
	const type = key.slice(0, idx);
	const id = key.slice(idx + 1);
	if (type === 'v2') return '#/automations';
	if (type === 'config') return '#/';
	return `#/${type}/${encodeURIComponent(id)}`;
}

export function downloadTextFile(filename: string, content: string, mime = 'application/json'): void {
	const blob = new Blob([content], { type: mime });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = filename;
	document.body.appendChild(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
}
