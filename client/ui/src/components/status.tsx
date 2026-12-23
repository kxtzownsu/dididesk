import type { ComponentProps, ReactNode } from "react";
import { classNames } from "../lib/class-names";
import { PixelGlyph } from "./pixel-glyph";

export type StatusTone = "ok" | "warn" | "bad" | "idle" | "busy";

export type StatusProps = ComponentProps<"span"> & {
  tone: StatusTone;
  children: ReactNode;
};

const GLYPHS: Record<StatusTone, readonly string[]> = {
  ok: ["#######", "#######", "#######", "#######", "#######", "...+...", ".+++++."],
  warn: ["###.###", "###.###", "#######", "###.###", "#######", "...+...", ".+++++."],
  bad: ["#######", "##.#.##", "###.###", "##.#.##", "#######", "...+...", ".+++++."],
  idle: ["#######", "#.....#", "#.....#", "#.....#", "#######", "...+...", ".+++++."],
  busy: ["#######", "#.....#", "#+.+.+#", "#.....#", "#######", "...+...", ".+++++."],
};

export function Status({ tone, className, children, ...rest }: StatusProps) {
  return (
    <span {...rest} className={classNames("ui-status", `ui-status-${tone}`, className)}>
      <PixelGlyph rows={GLYPHS[tone]} className="ui-status-mark" />
      <span>{children}</span>
    </span>
  );
}
