/** Time to hold before the hold action runs, in ms. */
const HOLD_MS = 450;
/** Movement that cancels a press, in px. */
const MOVE_TOLERANCE_PX = 10;
/** After a touch or pen press, the long-press `contextmenu` (Obsidian on iOS: after 0.8-1.2 s) is ignored this long. */
const TOUCH_CONTEXT_MS = 2000;

/** Screen position of a hold, for menus. */
export interface PressPoint {
	x: number;
	y: number;
}

/**
 * Tap and hold on an element: a tap (or click) runs `tap` with its position; holding with finger or pen, or a
 * right click, runs `hold`. A click only counts after a press on this element, so a redraw after
 * holding does not trigger the element that is now under the finger.
 */
export function on_press(el: HTMLElement, tap: (at: PressPoint) => void, hold: (at: PressPoint) => void): void {
	let timer: number | null = null;
	let start: PressPoint | null = null;
	let pressed = false;
	let held = false;
	let touch_time = 0;
	const cancel = (): void => {
		if (timer !== null) window.clearTimeout(timer);
		timer = null;
	};
	el.addEventListener('pointerdown', (evt) => {
		if (evt.button !== 0) return;
		pressed = true;
		held = false;
		start = { x: evt.clientX, y: evt.clientY };
		if (evt.pointerType === 'mouse') return;
		touch_time = Date.now();
		cancel();
		timer = window.setTimeout(() => {
			timer = null;
			held = true;
			navigator.vibrate?.(20);
			hold(start ?? { x: evt.clientX, y: evt.clientY });
		}, HOLD_MS);
	});
	el.addEventListener('pointermove', (evt) => {
		if (start && Math.hypot(evt.clientX - start.x, evt.clientY - start.y) > MOVE_TOLERANCE_PX) {
			cancel();
			pressed = false;
		}
	});
	el.addEventListener('pointerup', cancel);
	el.addEventListener('pointercancel', () => {
		cancel();
		pressed = false;
	});
	el.addEventListener('click', (evt) => {
		const run = pressed && !held;
		pressed = false;
		held = false;
		if (run) tap({ x: evt.clientX, y: evt.clientY });
	});
	el.addEventListener('contextmenu', (evt) => {
		evt.preventDefault();
		if (Date.now() - touch_time < TOUCH_CONTEXT_MS) return;
		hold({ x: evt.clientX, y: evt.clientY });
	});
}
