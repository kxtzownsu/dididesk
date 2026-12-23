import { useEffect, useLayoutEffect, useRef } from "react";

export const RELEASE_KEYBOARD_SHORTCUT = "Ctrl+Alt+Shift+M";

function isReleaseShortcut(event: KeyboardEvent): boolean {
  return event.ctrlKey && event.altKey && event.shiftKey && event.code === "KeyM";
}

export function useKeyboardRelease(surface: HTMLElement | null, onRelease?: () => void): void {
  const latest = useRef(onRelease);

  useLayoutEffect(() => {
    latest.current = onRelease;
  });

  useEffect(() => {
    if (!surface) return;
    const release = (event: KeyboardEvent) => {
      if (!isReleaseShortcut(event)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      surface.blur();
      latest.current?.();
    };
    surface.addEventListener("keydown", release, { capture: true });
    return () => surface.removeEventListener("keydown", release, { capture: true });
  }, [surface]);
}
