import { afterEach } from "bun:test";
import { Window } from "happy-dom";

const window = new Window({ url: "https://ui.example.com/" });
const BROWSER_OWNED = new Set(["navigator", "Event", "EventTarget", "CustomEvent"]);

for (const name of Object.getOwnPropertyNames(window)) {
  if (name in globalThis && !BROWSER_OWNED.has(name)) continue;
  Object.defineProperty(globalThis, name, {
    value: Reflect.get(window, name),
    configurable: true,
    writable: true,
  });
}
Object.defineProperty(globalThis, "window", { value: window, configurable: true, writable: true });
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const { cleanup } = await import("./render");
afterEach(cleanup);
