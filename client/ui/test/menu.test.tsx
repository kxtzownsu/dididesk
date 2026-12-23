import { beforeAll, describe, expect, mock, test } from "bun:test";
import { Menu } from "../src";
import type { MenuEntry } from "../src";
import { nextMenuIndex, typeaheadIndex } from "../src/components/menu-navigation";
import { choosePlacement } from "../src/lib/place-popover";
import { button, click, find, press, render } from "./support/render";
import { installPopover } from "./support/popover";

beforeAll(installPopover);

function setup() {
  const rename = mock();
  const restart = mock();
  const items: MenuEntry[] = [
    { label: "Rename", onSelect: rename },
    { label: "Restart", onSelect: restart, disabled: true },
    "separator",
    { label: "Sharp text", checked: true },
    { label: "Help", href: "https://ui.example.com/help" },
  ];
  render(<Menu label="Studio Mac" items={items} />);
  return { rename, restart, trigger: button("Studio Mac"), menu: find("[role=menu]") };
}

const focused = () => document.activeElement?.textContent;

describe("Menu", () => {
  test("opens on the first or last item with the arrow keys and tells its state", () => {
    const { trigger } = setup();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    press(trigger, "ArrowDown");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(focused()).toBe("Rename");
    press(find("[role=menu]"), "Escape");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);
    press(trigger, "ArrowUp");
    expect(focused()).toBe("Help");
  });

  test("moves with arrows, Home, End and typing", () => {
    const { trigger, menu } = setup();
    press(trigger, "ArrowDown");
    press(menu, "ArrowDown");
    expect(focused()).toBe("Restart");
    press(menu, "End");
    expect(focused()).toBe("Help");
    press(menu, "ArrowDown");
    expect(focused()).toBe("Rename");
    press(menu, "s");
    expect(focused()).toBe("Sharp text");
  });

  test("runs an item once, closes and gives focus back", () => {
    const { rename, trigger } = setup();
    press(trigger, "ArrowDown");
    click(button("Rename"));
    expect(rename).toHaveBeenCalledTimes(1);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);
  });

  test("keeps a disabled item reachable but inert", () => {
    const { restart, trigger } = setup();
    press(trigger, "ArrowDown");
    click(button("Restart"));
    expect(restart).not.toHaveBeenCalled();
    expect(button("Restart").getAttribute("aria-disabled")).toBe("true");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
  });

  test("uses the right roles for choices, links and separators", () => {
    setup();
    expect(find("[role=menuitemcheckbox]").getAttribute("aria-checked")).toBe("true");
    expect(find("a[role=menuitem]").getAttribute("href")).toBe("https://ui.example.com/help");
    expect(document.querySelectorAll("hr")).toHaveLength(1);
  });
});

describe("menu navigation", () => {
  test("wraps and handles an empty menu", () => {
    expect(nextMenuIndex("ArrowUp", 0, 3)).toBe(2);
    expect(nextMenuIndex("ArrowUp", -1, 3)).toBe(2);
    expect(nextMenuIndex("ArrowDown", 2, 3)).toBe(0);
    expect(nextMenuIndex("ArrowDown", -1, 0)).toBeNull();
    expect(nextMenuIndex("a", 0, 3)).toBeNull();
  });

  test("a repeated letter cycles while a longer word narrows", () => {
    const labels = ["rename", "restart", "remove"];
    expect(typeaheadIndex("r", 0, labels)).toBe(1);
    expect(typeaheadIndex("rr", 1, labels)).toBe(2);
    expect(typeaheadIndex("rem", 1, labels)).toBe(2);
    expect(typeaheadIndex("x", 1, labels)).toBe(1);
  });
});

describe("choosePlacement", () => {
  const popover = { width: 200, height: 150 };
  const viewport = { width: 360, height: 640 };

  test("stays below the anchor when there is room, and flips when there is not", () => {
    const options = { side: "bottom", align: "start", gap: 6 } as const;
    const high = { left: 20, right: 120, top: 40, bottom: 80 };
    expect(choosePlacement(high, popover, viewport, options)).toEqual({
      left: 20,
      top: 86,
      side: "bottom",
    });
    const low = { left: 20, right: 120, top: 560, bottom: 600 };
    expect(choosePlacement(low, popover, viewport, options)).toEqual({
      left: 20,
      top: 404,
      side: "top",
    });
  });

  test("never leaves the screen", () => {
    const right = { left: 320, right: 352, top: 40, bottom: 80 };
    const start = { side: "bottom", align: "start", gap: 6 } as const;
    expect(choosePlacement(right, popover, viewport, start).left).toBe(152);
    const left = { left: 8, right: 40, top: 40, bottom: 80 };
    const end = { side: "bottom", align: "end", gap: 6 } as const;
    expect(choosePlacement(left, popover, viewport, end).left).toBe(8);
    const tall = { width: 200, height: 620 };
    const placed = choosePlacement({ ...left, top: 300, bottom: 340 }, tall, viewport, end);
    expect(placed.top).toBeGreaterThanOrEqual(8);
    expect(placed.top + tall.height).toBeLessThanOrEqual(viewport.height - 8);
  });
});
