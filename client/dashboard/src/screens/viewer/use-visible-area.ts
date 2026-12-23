import { type CSSProperties, useSyncExternalStore } from "react";

function subscribe(onChange: () => void): () => void {
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", onChange);
  viewport?.addEventListener("scroll", onChange);
  return () => {
    viewport?.removeEventListener("resize", onChange);
    viewport?.removeEventListener("scroll", onChange);
  };
}

export function useVisibleArea(active: boolean): CSSProperties | undefined {
  const top = useSyncExternalStore(subscribe, () => window.visualViewport?.offsetTop ?? 0);
  const height = useSyncExternalStore(
    subscribe,
    () => window.visualViewport?.height ?? window.innerHeight,
  );
  return active ? { top, height } : undefined;
}
