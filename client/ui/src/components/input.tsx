import type { ComponentProps, ReactNode } from "react";
import { classNames } from "../lib/class-names";
import { useFieldControl } from "./field-context";

export type InputProps = ComponentProps<"input"> & {
  mono?: boolean | undefined;
  leading?: ReactNode;
  trailing?: ReactNode;
};

export function Input({ mono = false, leading, trailing, className, ...rest }: InputProps) {
  const control = useFieldControl(rest);
  return (
    <div className={classNames("ui-input", mono && "ui-input-mono", className)}>
      {leading ? <span className="ui-input-side">{leading}</span> : null}
      <input {...rest} {...control} className="ui-input-control" />
      {trailing ? <span className="ui-input-side">{trailing}</span> : null}
    </div>
  );
}
