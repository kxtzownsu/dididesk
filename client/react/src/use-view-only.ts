import { useLayoutEffect } from "react";

export function useViewOnly(surface: HTMLElement | null, viewOnly: boolean): void {
  useLayoutEffect(() => {
    if (!surface || !viewOnly) return;
    surface.blur();
    if (surface.ownerDocument.pointerLockElement === surface) {
      surface.ownerDocument.exitPointerLock();
    }
    surface.setAttribute("inert", "");
    return () => surface.removeAttribute("inert");
  }, [surface, viewOnly]);
}
