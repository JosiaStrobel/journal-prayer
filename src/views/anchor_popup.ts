/** Field below an element (instead of a hover popup), for finger, pen and mouse alike. */

/** Gap between the element and the field, in px. */
const GAP_PX = 4;

/**
 * One field at a time inside a scrolling container (which needs `position: relative`), placed below
 * an element and scrolling with it. A tap elsewhere in the container only closes the field: the view
 * passes its `pointerdown` and `click` events (capture phase) to `pointer_down` and `click`.
 */
export class AnchorPopup {
	private el: HTMLElement | null = null;
	private swallow = false;

	constructor(
		private readonly container: HTMLElement,
		private readonly cls: string,
	) {}

	/** Show the field below `anchor`, its content drawn by `fill`; replaces an open field. */
	show(anchor: HTMLElement, fill: (el: HTMLElement) => void): void {
		this.close();
		const el = this.container.createDiv({ cls: this.cls });
		fill(el);
		const box = this.container.getBoundingClientRect();
		const at = anchor.getBoundingClientRect();
		const top = at.bottom - box.top + this.container.scrollTop + GAP_PX;
		const centre = at.left - box.left + at.width / 2 - el.offsetWidth / 2;
		const left = Math.max(0, Math.min(centre, this.container.clientWidth - el.offsetWidth));
		el.setCssProps({ '--popup-top': `${top}px`, '--popup-left': `${left}px` });
		this.el = el;
	}

	/** Remove the field. */
	close(): void {
		this.el?.remove();
		this.el = null;
	}

	/** Forget the field after the container was emptied. */
	forget(): void {
		this.el = null;
	}

	/** `pointerdown` in the container: a press outside the open field closes it. */
	pointer_down(evt: PointerEvent): void {
		this.swallow = this.el !== null && !(evt.target instanceof Node && this.el.contains(evt.target));
		if (this.swallow) this.close();
	}

	/** `click` in the container: the click of the press that closed the field does nothing else. */
	click(evt: MouseEvent): void {
		if (!this.swallow) return;
		this.swallow = false;
		evt.stopPropagation();
		evt.preventDefault();
	}
}
