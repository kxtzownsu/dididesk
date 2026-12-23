import { useSyncExternalStore } from "react";

const NAVIGATED = "opendesk:navigated";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("popstate", onChange);
  window.addEventListener(NAVIGATED, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(NAVIGATED, onChange);
  };
}

export function usePathname(): string {
  return useSyncExternalStore(subscribe, () => window.location.pathname);
}

export function navigate(to: string, options: { replace?: boolean } = {}): void {
  window.history[options.replace ? "replaceState" : "pushState"](null, "", to);
  window.dispatchEvent(new Event(NAVIGATED));
}

export type Page =
  | { name: "machines"; machineId: string | null }
  | { name: "pair" }
  | { name: "settings" }
  | { name: "authorize"; machineId: string }
  | { name: "viewer"; machineId: string }
  | { name: "not-found" };

export function matchPage(pathname: string): Page {
  const [section = "", machineId, ...rest] = pathname.split("/").filter(Boolean);
  if (rest.length > 0) return { name: "not-found" };
  if (machineId) {
    if (section === "machines") return { name: "machines", machineId };
    if (section === "connect") return { name: "viewer", machineId };
    if (section === "authorize") return { name: "authorize", machineId };
    return { name: "not-found" };
  }
  if (section === "") return { name: "machines", machineId: null };
  if (section === "pair" || section === "settings") return { name: section };
  return { name: "not-found" };
}
