import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { InputStage } from "./support/input-stage.ts";
import { defineValue } from "./support/page.ts";

let stage: InputStage;
beforeEach(() => {
  stage = new InputStage();
  stage.start();
});
afterEach(() => stage.stop());

function usePlatform(platform: string): void {
  defineValue(globalThis, "navigator", { platform });
}

function useKeyboard(lock: () => Promise<void>): string[] {
  const calls: string[] = [];
  defineValue(globalThis, "navigator", {
    platform: "Win32",
    keyboard: {
      lock: () => {
        calls.push("lock");
        return lock();
      },
      unlock: () => calls.push("unlock"),
    },
  });
  return calls;
}

function setFullscreen(element: Element | null): void {
  stage.page.setDocument("fullscreenElement", element);
  stage.page.fire("document", "fullscreenchange");
}

test("sends physical key codes and keeps them from the browser", () => {
  expect(stage.key("keydown", "KeyA").defaultPrevented).toBe(true);
  expect(stage.key("keyup", "KeyA").defaultPrevented).toBe(true);
  expect(stage.takeKeys()).toEqual(["KeyA down", "KeyA up"]);
});

test("leaves keys without a usable code to the browser", () => {
  for (const code of ["", "Unidentified"]) {
    expect(stage.key("keydown", code).defaultPrevented).toBe(false);
  }
  expect(stage.control).toEqual([]);
});

describe("auto-repeat", () => {
  test("is forwarded as another down and ends with one up", () => {
    stage.key("keydown", "Backspace");
    expect(stage.key("keydown", "Backspace", true).defaultPrevented).toBe(true);
    stage.key("keydown", "Backspace", true);
    stage.key("keyup", "Backspace");
    expect(stage.takeKeys()).toEqual([
      "Backspace down",
      "Backspace down",
      "Backspace down",
      "Backspace up",
    ]);
  });

  test("is not forwarded for modifiers", () => {
    const modifiers = ["ShiftLeft", "ControlRight", "AltLeft", "MetaRight"];
    for (const code of modifiers) {
      stage.key("keydown", code);
      stage.takeControl();
      expect(stage.key("keydown", code, true).defaultPrevented).toBe(true);
      expect(stage.takeControl()).toEqual([]);
    }
  });
});

describe("CapsLock", () => {
  test("is one full press for the single event Mac browsers send", () => {
    usePlatform("MacIntel");
    stage.key("keydown", "CapsLock");
    expect(stage.takeKeys()).toEqual(["CapsLock down", "CapsLock up"]);
    stage.key("keyup", "CapsLock");
    expect(stage.takeKeys()).toEqual(["CapsLock down", "CapsLock up"]);
  });

  for (const platform of ["Win32", "Linux x86_64"]) {
    test(`is one full press for the pair of events on ${platform}`, () => {
      usePlatform(platform);
      stage.key("keydown", "CapsLock");
      stage.key("keydown", "CapsLock", true);
      stage.key("keyup", "CapsLock");
      expect(stage.takeKeys()).toEqual(["CapsLock down", "CapsLock up"]);
    });
  }
});

describe("Meta on a Mac", () => {
  test("releases the keys whose keyup the browser swallowed", () => {
    stage.key("keydown", "ShiftLeft");
    stage.key("keydown", "MetaLeft");
    stage.key("keydown", "KeyC");
    stage.key("keydown", "KeyV");
    stage.takeControl();
    stage.key("keyup", "MetaLeft");
    expect(stage.takeKeys()).toEqual(["KeyC up", "KeyV up", "MetaLeft up"]);
    stage.key("keyup", "ShiftLeft");
    expect(stage.takeKeys()).toEqual(["ShiftLeft up"]);
  });

  test("lets the same shortcut be pressed again while Meta stays down", () => {
    stage.key("keydown", "MetaLeft");
    stage.key("keydown", "KeyV");
    stage.takeControl();
    stage.key("keydown", "KeyV");
    expect(stage.takeKeys()).toEqual(["KeyV up", "KeyV down"]);
  });
});

describe("AltGr", () => {
  test("on Windows takes back the ControlLeft it brings along", () => {
    stage.key("keydown", "ControlLeft", { key: "Control" });
    stage.key("keydown", "AltRight", { key: "AltGraph", isAltGraph: true });
    const typed = { key: "ą", isAltGraph: true, ctrlKey: false, altKey: false };
    stage.key("keydown", "KeyA", typed);
    stage.key("keyup", "KeyA", typed);
    stage.key("keyup", "ControlLeft", { key: "Control" });
    stage.key("keyup", "AltRight", { key: "AltGraph" });
    expect(stage.takeKeys()).toEqual([
      "ControlLeft down",
      "ControlLeft up",
      "AltRight down",
      "KeyA down",
      "KeyA up",
      "AltRight up",
    ]);
  });

  test("stays down for browsers that only report it as AltGraph", () => {
    stage.key("keydown", "AltRight", { key: "AltGraph", altKey: false });
    stage.key("keydown", "KeyA", { altKey: false, isAltGraph: true });
    expect(stage.takeKeys()).toEqual(["AltRight down", "KeyA down"]);
  });

  test("leaves Control alone for a plain Alt", () => {
    stage.key("keydown", "ControlLeft");
    stage.key("keydown", "AltRight", { key: "Alt" });
    stage.key("keydown", "KeyA");
    expect(stage.takeKeys()).toEqual(["ControlLeft down", "AltRight down", "KeyA down"]);
  });
});

describe("a modifier whose keyup was lost", () => {
  for (const code of ["ShiftLeft", "ControlRight", "AltLeft", "MetaLeft"]) {
    test(`is released before the next key for ${code}`, () => {
      stage.key("keydown", code);
      stage.loseKeyUp(code);
      stage.key("keydown", "KeyA");
      expect(stage.takeKeys()).toEqual([`${code} down`, `${code} up`, "KeyA down"]);
    });
  }

  test("is released before the next click", () => {
    stage.key("keydown", "ShiftLeft");
    stage.loseKeyUp("ShiftLeft");
    stage.pointer("pointerdown", { clientX: 400, clientY: 300, buttons: 1 });
    expect(stage.takeKeys()).toEqual(["ShiftLeft down", "ShiftLeft up", "button"]);
  });

  test("takes the keys pressed with Meta along", () => {
    stage.key("keydown", "MetaLeft");
    stage.key("keydown", "KeyC");
    stage.loseKeyUp("MetaLeft");
    stage.takeControl();
    stage.key("keydown", "KeyA");
    expect(stage.takeKeys()).toEqual(["KeyC up", "MetaLeft up", "KeyA down"]);
  });

  test("does not affect modifiers that are still down", () => {
    stage.key("keydown", "ShiftLeft");
    stage.key("keydown", "ShiftRight");
    stage.key("keyup", "ShiftRight");
    stage.key("keydown", "CapsLock");
    stage.key("keydown", "KeyA");
    stage.pointer("pointerdown", { clientX: 400, clientY: 300, buttons: 1 });
    const keys = stage.takeKeys();
    expect(keys).not.toContain("ShiftLeft up");
  });
});

describe("the page around the surface", () => {
  test("does not see the keys that are forwarded", () => {
    const seen: string[] = [];
    for (const type of ["keydown", "keyup"] as const) {
      document.addEventListener(type, (event) => seen.push(`${event.code} ${type}`));
    }
    for (const code of ["Escape", "Unidentified"]) {
      stage.key("keydown", code);
      stage.key("keyup", code);
    }
    expect(seen).toEqual(["Unidentified keydown", "Unidentified keyup"]);
  });
});

describe("release", () => {
  const causes: { name: string; cause: () => void }[] = [
    { name: "blur", cause: () => stage.page.fire("surface", "blur") },
    {
      name: "window blur",
      cause: () => stage.page.fire("window", "blur"),
    },
    {
      name: "a hidden page",
      cause: () => {
        stage.page.setDocument("hidden", true);
        stage.page.fire("document", "visibilitychange");
      },
    },
    { name: "pointer cancel", cause: () => stage.pointer("pointercancel") },
    { name: "teardown", cause: () => stage.dispose() },
  ];
  for (const { name, cause } of causes) {
    test(`is sent once on ${name}`, () => {
      stage.key("keydown", "KeyW");
      stage.pointer("pointerdown", { clientX: 400, clientY: 300, buttons: 1 });
      stage.takeControl();
      cause();
      cause();
      expect(stage.takeControl()).toEqual([{ type: "release" }]);
    });
  }

  test("is not sent when nothing is held", () => {
    for (const { cause } of causes) cause();
    expect(stage.control).toEqual([]);
  });

  test("does not send an up for a key or button that is let go later", () => {
    stage.key("keydown", "KeyW");
    stage.pointer("pointerdown", { clientX: 400, clientY: 300, buttons: 1 });
    stage.page.fire("surface", "blur");
    stage.takeControl();
    stage.key("keyup", "KeyW");
    stage.pointer("pointermove", { clientX: 410, clientY: 300, buttons: 1 });
    stage.pointer("pointerup", { clientX: 410, clientY: 300, buttons: 0 });
    expect(stage.takeControl()).toEqual([]);
  });

  test("leaves later input working normally", () => {
    stage.key("keydown", "KeyW");
    stage.pointer("pointerdown", { clientX: 400, clientY: 300, buttons: 1 });
    stage.pointer("pointercancel");
    stage.takeControl();
    stage.key("keydown", "KeyW", true);
    stage.key("keyup", "KeyW");
    stage.key("keyup", "KeyW");
    stage.key("keydown", "KeyW");
    stage.key("keyup", "KeyW");
    stage.pointer("pointerdown", { clientX: 400, clientY: 300, buttons: 1 });
    stage.pointer("pointerup", { clientX: 400, clientY: 300, buttons: 0 });
    expect(stage.takeKeys()).toEqual([
      "KeyW down",
      "KeyW up",
      "KeyW down",
      "KeyW up",
      "button",
      "button",
    ]);
  });
});

describe("keyboard lock", () => {
  test("follows fullscreen on and off", () => {
    const calls = useKeyboard(() => Promise.resolve());
    setFullscreen(document.body);
    expect(calls).toEqual(["lock"]);
    setFullscreen(null);
    expect(calls).toEqual(["lock", "unlock"]);
  });

  test("starts in a shadow root only when the surface is in the fullscreen part", () => {
    const calls = useKeyboard(() => Promise.resolve());
    const { root, host } = stage.moveToShadow();
    const toolbar = document.createElement("div");
    root.append(toolbar);
    defineValue(root, "fullscreenElement", toolbar);
    setFullscreen(host);
    expect(calls).toEqual([]);
    defineValue(root, "fullscreenElement", stage.page.surface);
    setFullscreen(host);
    expect(calls).toEqual(["lock"]);
    defineValue(root, "fullscreenElement", null);
    setFullscreen(document.body);
    expect(calls).toEqual(["lock"]);
    setFullscreen(null);
    expect(calls).toEqual(["lock", "unlock"]);
  });

  test("ends with the session", () => {
    const calls = useKeyboard(() => Promise.resolve());
    setFullscreen(stage.page.surface);
    stage.dispose();
    expect(calls).toEqual(["lock", "unlock"]);
  });

  test("reports a refusal", async () => {
    useKeyboard(() => Promise.reject(new Error("no")));
    setFullscreen(stage.page.surface);
    await Bun.sleep(1);
    expect(stage.errors.map(({ code }) => code)).toEqual(["keyboard-lock-failed"]);
  });

  test("is skipped where the browser has none", () => {
    usePlatform("Win32");
    setFullscreen(stage.page.surface);
    expect(stage.errors).toEqual([]);
  });
});
