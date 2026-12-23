function toggle(element: HTMLElement, open: boolean): void {
  if (element.hasAttribute("data-test-open") === open) return;
  element.toggleAttribute("data-test-open", open);
  const event = new Event("toggle");
  Object.assign(event, { newState: open ? "open" : "closed" });
  element.dispatchEvent(event);
}

export function installPopover(): void {
  Object.assign(HTMLElement.prototype, {
    showPopover(this: HTMLElement) {
      toggle(this, true);
    },
    hidePopover(this: HTMLElement) {
      toggle(this, false);
    },
  });
}
