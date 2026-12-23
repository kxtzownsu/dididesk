import { expect, test } from "bun:test";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { mark } from "../../../brand/mark";
import * as ui from "../src";
import { MARK_PATH } from "../src/brand/logo";
import { RAMP } from "../src/dither/quantize";

const noop = () => undefined;

const SAMPLES: Record<string, () => ReactNode> = {
  Button: () => <ui.Button loading>Go</ui.Button>,
  Panel: () => <ui.Panel>Text</ui.Panel>,
  PanelHeader: () => <ui.PanelHeader title="Title" icon="i" actions="a" />,
  Inset: () => <ui.Inset raised>Text</ui.Inset>,
  Status: () => <ui.Status tone="busy">Connecting</ui.Status>,
  Field: () => (
    <ui.Field label="Name" error="Wrong">
      <ui.Input />
    </ui.Field>
  ),
  Input: () => <ui.Input leading="a" trailing="b" />,
  Select: () => <ui.Select />,
  Switch: () => <ui.Switch label="Sound" />,
  Segmented: () => (
    <ui.Segmented value="a" onChange={noop} options={[{ value: "a", label: "A" }]} />
  ),
  Dialog: () => <ui.Dialog open onClose={noop} title="Title" />,
  Menu: () => <ui.Menu label="More" items={[{ label: "One" }, "separator"]} />,
  Tooltip: () => (
    <ui.Tooltip label="Tip">
      <ui.Button>Go</ui.Button>
    </ui.Tooltip>
  ),
  CopyButton: () => <ui.CopyButton value="x" />,
  Toast: () => <ui.Toast onDismiss={noop}>Saved</ui.Toast>,
  ToastRegion: () => <ui.ToastRegion />,
  Figure: () => <ui.Figure value="4" unit="ms" />,
  DotBars: () => <ui.DotBars label="Delay" values={[1, 2]} />,
  DotMeter: () => <ui.DotMeter label="Memory" value={1} max={2} />,
  DitherCanvas: () => <ui.DitherCanvas scene="desk" seed="a" cell={3} />,
  DitherThumb: () => <ui.DitherThumb seed="a" size={44} />,
  Logo: () => <ui.Logo size={32} />,
  Wordmark: () => <ui.Wordmark />,
};

test("every component in the contract is covered here", () => {
  const components = Object.keys(ui).filter((name) => name !== "buttonClass");
  expect(Object.keys(SAMPLES).toSorted()).toEqual(components.toSorted());
});

test.each(Object.entries(SAMPLES))(
  "%s renders on the server without inline styles",
  (_name, Sample) => {
    const html = renderToString(<Sample />);
    expect(html).not.toContain("style=");
    expect(html).not.toContain("<script");
  },
);

test("the logo is the brand mark", () => {
  expect(MARK_PATH).toBe(mark.path);
});

test("the dither palette is the accent scale", async () => {
  const css = await Bun.file(new URL("../src/styles/tokens.css", import.meta.url)).text();
  const token = (step: number) => new RegExp(`--accent-${step}: (#\\w+);`).exec(css)?.[1] ?? "";
  expect<string[]>(RAMP.slice(1)).toEqual([800, 700, 600, 500, 400, 200, 50].map(token));
});
