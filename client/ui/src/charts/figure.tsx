import type { ComponentProps, ReactNode } from "react";
import { classNames } from "../lib/class-names";

export type FigureProps = Omit<ComponentProps<"span">, "children"> & {
  value: ReactNode;
  unit?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl" | undefined;
};

export function Figure({ value, unit, size = "md", className, ...rest }: FigureProps) {
  return (
    <span {...rest} className={classNames("ui-figure", `ui-figure-${size}`, className)}>
      <span className="ui-figure-value">{value}</span>
      {unit ? <span className="ui-figure-unit"> {unit}</span> : null}
    </span>
  );
}
