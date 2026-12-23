import { type RefObject, useSyncExternalStore } from "react";

function subscribe(onChange: () => void): () => void {
  document.addEventListener("fullscreenchange", onChange);
  return () => document.removeEventListener("fullscreenchange", onChange);
}

async function setFullscreen(element: HTMLElement | null, on: boolean): Promise<void> {
  if (on) await element?.requestFullscreen();
  else await document.exitFullscreen();
}

export function useFullscreen(target: RefObject<HTMLElement | null>) {
  const active = useSyncExternalStore(subscribe, () => Boolean(document.fullscreenElement));
  return {
    active,
    supported: document.fullscreenEnabled,
    toggle: () => {
      setFullscreen(target.current, !active).catch((cause: unknown) => console.error(cause));
    },
  };
}
