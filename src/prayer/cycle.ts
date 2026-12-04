/** Prayer cycle (`prayer-cycle`): an interval like `1w`, or weekdays like `mon, thu`. */
export type Cycle =
	| { kind: 'interval'; count: number; unit: 'd' | 'w' | 'm' }
	| { kind: 'weekdays'; days: number[] };

/** Weekday names in the order of `Date.getDay()` (0 = Sunday). */
export const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

const INTERVAL = /^(\d{1,3})\s*([dwm])$/;

/** Parse a cycle value; null if invalid. Case and spacing are ignored. */
export function parse_cycle(raw: unknown): Cycle | null {
	if (typeof raw !== 'string') return null;
	const value = raw.trim().toLowerCase();
	const m = INTERVAL.exec(value);
	if (m) {
		const count = Number(m[1]);
		return count > 0 ? { kind: 'interval', count, unit: m[2] as 'd' | 'w' | 'm' } : null;
	}
	const parts = value.split(/[\s,]+/).filter((p) => p !== '');
	if (parts.length === 0) return null;
	const days = new Set<number>();
	for (const part of parts) {
		const day = (WEEKDAYS as readonly string[]).indexOf(part);
		if (day < 0) return null;
		days.add(day);
	}
	return { kind: 'weekdays', days: [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)) };
}

/** Cycle in its written form, e.g. `2w` or `mon, thu` (weekdays from Monday). */
export function format_cycle(cycle: Cycle): string {
	if (cycle.kind === 'interval') return `${cycle.count}${cycle.unit}`;
	return cycle.days.map((d) => WEEKDAYS[d]).join(', ');
}
