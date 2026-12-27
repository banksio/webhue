export type ThemeMode = 'system' | 'dark' | 'light';
export type TimeMode = 'relative' | 'absolute';

const STORAGE_KEY = 'webhue:settings';

interface PersistedSettings {
	theme: ThemeMode;
	timeMode: TimeMode;
}

class SettingsStore {
	theme = $state<ThemeMode>('system');
	timeMode = $state<TimeMode>('relative');
	/** Session-only write gate: never persisted to localStorage */
	writesEnabled = $state<boolean>(false);
	/** Off by default; when true polls every 10s while connected to a live bridge */
	autoRefresh = $state<boolean>(false);
	/** Sidebar collapse state on narrow screens */
	sidebarOpen = $state<boolean>(true);
	/** Currently resolved dark mode boolean for charts/flow */
	resolvedDark = $state<boolean>(false);

	private mediaQuery: MediaQueryList | null = null;

	constructor() {
		if (typeof window !== 'undefined') {
			this.load();
			this.mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
			this.mediaQuery.addEventListener('change', () => this.applyTheme());
			this.applyTheme();
		}
	}

	private load(): void {
		try {
			const raw = localStorage.getItem(STORAGE_KEY);
			if (!raw) return;
			const parsed = JSON.parse(raw) as Partial<PersistedSettings>;
			if (parsed.theme === 'system' || parsed.theme === 'dark' || parsed.theme === 'light') {
				this.theme = parsed.theme;
			}
			if (parsed.timeMode === 'relative' || parsed.timeMode === 'absolute') {
				this.timeMode = parsed.timeMode;
			}
		} catch {
			// Ignore invalid stored settings
		}
	}

	private save(): void {
		if (typeof window === 'undefined') return;
		try {
			const payload: PersistedSettings = {
				theme: this.theme,
				timeMode: this.timeMode
			};
			localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
		} catch {
			// Ignore storage quota errors
		}
	}

	setTheme(mode: ThemeMode): void {
		this.theme = mode;
		this.applyTheme();
		this.save();
	}

	cycleTheme(): void {
		const order: ThemeMode[] = ['system', 'dark', 'light'];
		const next = order[(order.indexOf(this.theme) + 1) % order.length];
		this.setTheme(next);
	}

	setTimeMode(mode: TimeMode): void {
		this.timeMode = mode;
		this.save();
	}

	toggleTimeMode(): void {
		this.setTimeMode(this.timeMode === 'relative' ? 'absolute' : 'relative');
	}

	applyTheme(): void {
		if (typeof document === 'undefined') return;
		const prefersDark = this.mediaQuery?.matches ?? false;
		const dark = this.theme === 'dark' || (this.theme === 'system' && prefersDark);
		this.resolvedDark = dark;
		document.documentElement.classList.toggle('dark', dark);
	}
}

export const settings = new SettingsStore();
