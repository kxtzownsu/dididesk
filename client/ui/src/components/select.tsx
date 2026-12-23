import { ChevronsUpDown } from "lucide-react";
import type { ComponentProps } from "react";
import { classNames } from "../lib/class-names";
import { useFieldControl } from "./field-context";

export type SelectProps = ComponentProps<"select">;

export function Select({ className, children, ...rest }: SelectProps) {
  const control = useFieldControl(rest);
  return (
    <div className={classNames("ui-select", className)}>
      <select {...rest} {...control} className="ui-select-control">
        {children}
      </select>
      <ChevronsUpDown className="ui-select-arrow" size={14} aria-hidden="true" />
    </div>
  );
}
