import { Menu, type MenuItem, Platform, setTooltip } from 'obsidian';
import { LongPressLabels } from './long_press_labels';

/** Undocumented element of a menu or menu item (`dom`); null if Obsidian no longer has it. */
function dom_of(part: Menu | MenuItem): HTMLElement | null {
	const dom = (part as unknown as { dom?: unknown }).dom;
	return dom instanceof HTMLElement ? dom : null;
}

/**
 * True while the active window is a phone sidebar with "Native interface" on (Obsidian 1.16): it
 * is a web view of its own (undocumented body class). A DOM menu there makes Obsidian close the
 * sidebar and show the menu over the note.
 */
export function in_sidebar_web_view(): boolean {
	return activeDocument.body.hasClass('is-sidebar-web-view');
}

/**
 * New menu drawn by Obsidian's own DOM where possible. A native menu (macOS, phones) ignores item
 * elements: no tooltips, no icon colors, no menus on top of each other. Phone sidebars with
 * "Native interface" have to use it nevertheless, see `in_sidebar_web_view`.
 */
export function dom_menu(): Menu {
	const menu = new Menu();
	return in_sidebar_web_view() ? menu : menu.setUseNativeMenu(false);
}

/** Tooltip of a menu item: shown on hover, and on mobile on long press (see `menu_tooltips`). */
export function item_tooltip(item: MenuItem, text: string): void {
	const dom = dom_of(item);
	if (dom) setTooltip(dom, text, { placement: 'left' });
}

/** Theme colors for menu item icons (`styles.css`: `journal-prayer-icon-<color>`). */
export type IconColor = 'blue' | 'purple' | 'green' | 'yellow' | 'orange' | 'red' | 'cyan';

/** Color the icon of a menu item; without the item element it stays in the theme's color. */
export function item_color(item: MenuItem, color: IconColor): void {
	dom_of(item)?.addClass(`journal-prayer-icon-${color}`);
}

/** Add an item with title, icon and an optional icon color (null = theme color). */
export function add_menu_item(menu: Menu, title: string, icon: string, color: IconColor | null, run: () => void): void {
	menu.addItem((item) => {
		item.setTitle(title).setIcon(icon).onClick(run);
		if (color) item_color(item, color);
	});
}

/**
 * Make item tooltips of `menu` reachable on mobile: holding an item shows its tooltip, and the
 * click that ends the long press does not run the item. Without the menu element, nothing happens.
 */
export function menu_tooltips(menu: Menu): void {
	const dom = dom_of(menu);
	if (!dom || !Platform.isMobile) return;
	const labels = new LongPressLabels(dom, '.menu-item[aria-label]');
	// Capture phase: stop the click before it reaches the item.
	dom.addEventListener(
		'click',
		(evt) => {
			if (!labels.consume_click()) return;
			evt.stopPropagation();
			evt.preventDefault();
		},
		true,
	);
}

/**
 * Keep presses in `menu` from reaching the window, where open menus below take them as a click
 * outside and close. Without the menu element, the menus below close as usual.
 */
export function keep_menus_below(menu: Menu): void {
	const dom = dom_of(menu);
	if (!dom) return;
	for (const type of ['mousedown', 'click'] as const) {
		// The element is discarded with the menu, so the listeners need no removal.
		dom.addEventListener(type, (evt) => evt.stopPropagation());
	}
}
