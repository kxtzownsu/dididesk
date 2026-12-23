import { Window } from "happy-dom";

const window = new Window({ url: "https://desk.example.com/" });

for (const name of Object.getOwnPropertyNames(window)) {
  if (name in globalThis && !["navigator", "Event", "EventTarget"].includes(name)) continue;
  Object.defineProperty(globalThis, name, {
    value: Reflect.get(window, name),
    configurable: true,
    writable: true,
  });
}
Object.defineProperty(globalThis, "window", { value: window, configurable: true, writable: true });
Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
