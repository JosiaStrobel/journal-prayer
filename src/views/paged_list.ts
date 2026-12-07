/** Long lists drawn page by page: the next page is appended when the view scrolls near the end. */

/** Items drawn at once. */
const PAGE_SIZE = 30;

/** List that draws `page_size` items at a time; `render_item` gets the previous item (e.g. for group headings). */
export class PagedList<T> {
	private items: readonly T[] = [];
	private shown = 0;
	private el: HTMLElement | null = null;

	constructor(
		private readonly render_item: (el: HTMLElement, item: T, prev: T | null) => void,
		private readonly page_size = PAGE_SIZE,
	) {}

	/** Draw the items into `el`, at least `min_count` of them (to keep the place after a redraw). */
	render(el: HTMLElement, items: readonly T[], min_count = 0): void {
		this.el = el;
		this.items = items;
		this.shown = 0;
		this.append(Math.max(this.page_size, min_count));
	}

	/** Number of items drawn. */
	get count(): number {
		return this.shown;
	}

	/** Draw the next page; false if all items are drawn already. */
	more(): boolean {
		if (!this.el || this.shown >= this.items.length) return false;
		this.append(this.page_size);
		return true;
	}

	/** Forget the list (its element was removed). */
	reset(): void {
		this.el = null;
		this.items = [];
		this.shown = 0;
	}

	private append(count: number): void {
		const end = Math.min(this.items.length, this.shown + count);
		for (let i = this.shown; i < end; i++) this.render_item(this.el!, this.items[i]!, this.items[i - 1] ?? null);
		this.shown = end;
	}
}
