import { describe, expect, test } from "bun:test";
import { DotBars, DotMeter } from "../src";
import { layoutDots, mergeValues } from "../src/charts/dot-columns";
import { litSegments } from "../src/charts/dot-meter";
import { find, render } from "./support/render";

describe("DotBars", () => {
  test("summarises the values for screen readers", () => {
    const view = render(
      <DotBars label="Delay" values={[20, 48, 24]} formatValue={(value) => `${value} ms`} />,
    );
    expect(find("[role=img]").getAttribute("aria-label")).toBe(
      "Delay. Latest 24 ms, highest 48 ms.",
    );
    view.update(<DotBars label="Delay" values={[]} />);
    expect(find("[role=img]").getAttribute("aria-label")).toBe("Delay. No data yet.");
  });

  test("scales to the maximum and keeps small values visible", () => {
    const { columns, rows } = layoutDots([0, 1, 50, 200], 100, 180, 100);
    expect(rows).toBe(20);
    expect(columns.map((column) => column.rows)).toEqual([0, 1, 10, 20]);
  });

  test("puts the newest value at the right edge and stays inside the width", () => {
    for (const width of [47, 301, 393, 1180]) {
      const { columns } = layoutDots([3, 9], undefined, width, 60);
      expect(columns.at(-1)?.rows).toBe(12);
      const last = columns.at(-1);
      expect((last?.left ?? 0) + (last?.dots ?? 0) * 5 - 2).toBeLessThanOrEqual(width);
    }
  });

  test("groups values evenly from the newest and keeps the peaks", () => {
    expect(mergeValues([1, 2, 9, 4, 5], 3)).toEqual([1, 9, 5]);
    expect(mergeValues([1, 2], 3)).toEqual([1, 2]);
    expect(mergeValues([], 3)).toEqual([]);
  });

  test("still draws a baseline with no data", () => {
    const { columns } = layoutDots([], undefined, 200, 60);
    expect(columns.length).toBeGreaterThan(1);
    expect(columns.every((column) => column.rows === 0)).toBe(true);
  });
});

describe("DotMeter", () => {
  test("is a meter with a value inside its range", () => {
    render(<DotMeter label="Memory" value={140} max={100} />);
    const meter = find("[role=meter]");
    expect(meter.getAttribute("aria-valuenow")).toBe("100");
    expect(meter.getAttribute("aria-valuemax")).toBe("100");
    expect(meter.querySelectorAll("[data-lit]")).toHaveLength(24);
  });

  test("lights something for any value above zero", () => {
    expect(litSegments(0, 100, 24)).toBe(0);
    expect(litSegments(0.1, 100, 24)).toBe(1);
    expect(litSegments(50, 100, 24)).toBe(12);
    expect(litSegments(5, 0, 24)).toBe(0);
    expect(litSegments(Number.NaN, 100, 24)).toBe(0);
  });
});
