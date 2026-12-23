import { Window } from "happy-dom";

const window = new Window({ url: "https://desk.example.com/" });
const REPLACED = new Set(["navigator", "Event", "EventTarget", "CustomEvent", "FormData"]);

for (const name of Object.getOwnPropertyNames(window)) {
  if (name in globalThis && !REPLACED.has(name)) continue;
  Object.defineProperty(globalThis, name, {
    value: Reflect.get(window, name),
    configurable: true,
    writable: true,
  });
}
Object.defineProperty(globalThis, "window", { value: window, configurable: true, writable: true });
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
for (const name of ["showPopover", "hidePopover"]) {
  Object.defineProperty(window.HTMLElement.prototype, name, { value: () => undefined });
}
