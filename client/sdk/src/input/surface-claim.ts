import { isForwardable } from "./keyboard.ts";

export const USER_SELECT = "-webkit-user-select";

type Claim = { holders: number; restore: () => void };

const claims = new WeakMap<HTMLElement, Claim>();

function keepFromPage(event: KeyboardEvent): void {
  if (!isForwardable(event)) return;
  event.preventDefault();
  event.stopPropagation();
}

function prepare(surface: HTMLElement): Claim {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const { touchAction } = surface.style;
  const userSelect = surface.style.getPropertyValue(USER_SELECT);
  const needsTabIndex = surface.tabIndex < 0 && !surface.hasAttribute("tabindex");
  surface.style.touchAction = "none";
  surface.style.setProperty(USER_SELECT, "none");
  if (needsTabIndex) surface.tabIndex = 0;
  surface.addEventListener("keydown", keepFromPage, { signal });
  surface.addEventListener("keyup", keepFromPage, { signal });
  const restore = () => {
    lifetime.abort();
    surface.style.touchAction = touchAction;
    surface.style.setProperty(USER_SELECT, userSelect);
    if (needsTabIndex) surface.removeAttribute("tabindex");
  };
  return { holders: 0, restore };
}

export function claimSurface(surface: HTMLElement): () => void {
  const claim = claims.get(surface) ?? prepare(surface);
  claims.set(surface, claim);
  claim.holders += 1;
  let isHeld = true;
  return () => {
    if (!isHeld) return;
    isHeld = false;
    claim.holders -= 1;
    if (claim.holders > 0) return;
    claims.delete(surface);
    claim.restore();
  };
}
