export type TreeScope = Partial<
  Pick<ShadowRoot, "pointerLockElement" | "fullscreenElement" | "host">
>;

export function scopeOf(node: Node): TreeScope {
  return node.getRootNode() as TreeScope;
}

export function holdsPointerLock(surface: HTMLElement): boolean {
  return surface.contains(scopeOf(surface).pointerLockElement ?? null);
}

export function isInFullscreen(element: Element): boolean {
  const { fullscreenElement, host } = scopeOf(element);
  if (fullscreenElement) return fullscreenElement.contains(element);
  return host ? isInFullscreen(host) : false;
}

export function parentAcrossShadow(element: Element): Element | null {
  return element.parentElement ?? scopeOf(element).host ?? null;
}
