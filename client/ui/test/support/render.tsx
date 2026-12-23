import { act } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";

const mounted = new Set<{ root: Root; container: HTMLElement }>();

export type Rendered = {
  container: HTMLElement;
  update: (node: ReactNode) => void;
  unmount: () => void;
};

export function render(node: ReactNode): Rendered {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const entry = { root, container };
  mounted.add(entry);
  act(() => root.render(node));
  return {
    container,
    update: (next) => act(() => root.render(next)),
    unmount: () => release(entry),
  };
}

function release(entry: { root: Root; container: HTMLElement }): void {
  act(() => entry.root.unmount());
  entry.container.remove();
  mounted.delete(entry);
}

export function cleanup(): void {
  for (const entry of mounted) release(entry);
}

export function find(selector: string, within: ParentNode = document): HTMLElement {
  return findAs(HTMLElement, selector, within);
}

export function findAs<Found extends Element>(
  type: abstract new (...input: never[]) => Found,
  selector: string,
  within: ParentNode = document,
): Found {
  const element = within.querySelector(selector);
  if (!(element instanceof type)) throw new Error(`No ${type.name} matches ${selector}`);
  return element;
}

export function button(name: string): HTMLButtonElement {
  const match = [...document.querySelectorAll("button")].find(
    (candidate) => (candidate.getAttribute("aria-label") ?? candidate.textContent) === name,
  );
  if (!match) throw new Error(`There is no "${name}" button`);
  return match;
}

export function fire(element: Element, event: Event): boolean {
  let allowed = true;
  act(() => {
    allowed = element.dispatchEvent(event);
  });
  return allowed;
}

export function click(element: HTMLElement): void {
  act(() => element.click());
}

export function press(element: Element, key: string): boolean {
  return fire(element, new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

export async function settle(milliseconds = 0): Promise<void> {
  await act(() => Bun.sleep(milliseconds));
}
