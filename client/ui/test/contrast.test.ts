import { describe, expect, test } from "bun:test";

const styles = new URL("../src/styles/", import.meta.url);
const read = (name: string) => Bun.file(new URL(name, styles)).text();
const [tokens, button, panel, status, menu, tooltip, dialog, toast, segmented, switches] =
  await Promise.all(
    [
      "tokens.css",
      "button.css",
      "panel.css",
      "status.css",
      "menu.css",
      "tooltip.css",
      "dialog.css",
      "toast.css",
      "segmented.css",
      "switch.css",
    ].map(read),
  );

function resolve(value: string): string {
  const name = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
  if (!name) return value;
  const found = new RegExp(`${name}: (#\\w+);`).exec(tokens ?? "")?.[1];
  if (!found) throw new Error(`No token ${name}`);
  return found;
}

function declared(css: string | undefined, selector: string, property: string): string {
  const escaped = selector.replaceAll(/[.[\]"=:()*]/g, String.raw`\$&`);
  const block = new RegExp(`(?:^|\\n|,\\n)${escaped}(?:,[^{]*)? \\{([^}]*)\\}`).exec(
    css ?? "",
  )?.[1];
  const value = new RegExp(`\\n\\s+${property}: ([^;]+);`).exec(block ?? "")?.[1];
  if (!value) throw new Error(`No ${property} in ${selector}`);
  return value;
}

function colours(css: string | undefined, selector: string, property = "background"): string[] {
  const value = declared(css, selector, property);
  return (value.match(/var\(--[\w-]+\)|#[\da-f]{3,6}\b/g) ?? []).map(resolve);
}

function luminance(hex: string): number {
  const full = hex.length === 4 ? hex.replaceAll(/[\da-f]/g, "$&$&") : hex;
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) => {
    const channel = Number.parseInt(full.slice(at, at + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(one: string, other: string): number {
  const [light = 0, dark = 0] = [luminance(one), luminance(other)].toSorted((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const SURFACES = [
  ...["--bg", "--surface", "--raised"].map((name) => resolve(`var(${name})`)),
  ...colours(panel, ".ui-panel"),
  ...colours(dialog, ".ui-dialog"),
  ...colours(toast, ".ui-toast"),
];

describe("text", () => {
  test.each([
    "--ink",
    "--ink-2",
    "--ink-3",
    "--ok",
    "--warn",
    "--bad",
    "--accent-200",
    "--accent-300",
  ])("%s passes AA on every surface", (name) => {
    for (const surface of SURFACES)
      expect(contrast(resolve(`var(${name})`), surface)).toBeGreaterThanOrEqual(4.5);
  });

  test.each([
    ["menu item", menu, ".ui-menu", "--ink"],
    ["menu shortcut", menu, ".ui-menu", "--ink-2"],
    ["highlighted menu item", menu, ".ui-menu-item:hover", "--ink"],
    ["highlighted menu shortcut", menu, ".ui-menu-item:hover", "--ink-2"],
    ["tooltip", tooltip, ".ui-tooltip", "--ink"],
    ["picked segment", segmented, ".ui-segment:has(:checked)", "--ink"],
    ["secondary button", button, ".ui-button-secondary:hover", "--ink"],
  ] as const)("%s passes AA", (_name, css, selector, ink) => {
    for (const surface of colours(css, selector))
      expect(contrast(resolve(`var(${ink})`), surface)).toBeGreaterThanOrEqual(4.5);
  });

  test.each(["", ":hover", ":active"])("primary and danger buttons pass AA%s", (state) => {
    const primary = colours(button, ".ui-button-primary", "color")[0] ?? "";
    for (const surface of colours(button, `.ui-button-primary${state}`))
      expect(contrast(primary, surface)).toBeGreaterThanOrEqual(4.5);
    const danger = colours(button, ".ui-button-danger", "color")[0] ?? "";
    for (const surface of colours(button, `.ui-button-danger${state}`))
      expect(contrast(danger, surface)).toBeGreaterThanOrEqual(4.5);
  });

  test("danger menu items pass AA", () => {
    const ink = colours(menu, ".ui-menu-item-danger", "color")[0] ?? "";
    for (const surface of [
      ...colours(menu, ".ui-menu"),
      ...colours(menu, ".ui-menu-item-danger:hover"),
    ])
      expect(contrast(ink, surface)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("marks and controls", () => {
  test.each(["ok", "warn", "bad", "idle", "busy"])("the %s mark passes 3 to 1", (tone) => {
    const [mark = ""] = colours(status, `.ui-status-${tone} .ui-status-mark`, "color");
    for (const surface of SURFACES) expect(contrast(mark, surface)).toBeGreaterThanOrEqual(3);
  });

  test("a switch stands out in both positions", () => {
    const [edge = ""] = colours(switches, ".ui-switch", "border");
    const [onEdge = ""] = colours(switches, ".ui-switch:checked", "border-color");
    for (const surface of SURFACES) {
      expect(contrast(edge, surface)).toBeGreaterThanOrEqual(3);
      expect(contrast(onEdge, surface)).toBeGreaterThanOrEqual(3);
    }
  });
});
