import { use, useId } from "react";
import type { ReactNode } from "react";
import { classNames } from "../lib/class-names";
import { FieldContext } from "./field-context";

export type SegmentedOption<Value extends string> = {
  value: Value;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean | undefined;
};

export type SegmentedProps<Value extends string> = {
  options: readonly SegmentedOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  label?: string | undefined;
  name?: string | undefined;
  disabled?: boolean | undefined;
  className?: string | undefined;
};

export function Segmented<Value extends string>({
  options,
  value,
  onChange,
  label,
  name,
  disabled = false,
  className,
}: SegmentedProps<Value>) {
  const generatedName = useId();
  const field = use(FieldContext);
  return (
    <div
      role="radiogroup"
      id={field?.controlId}
      aria-label={label}
      aria-labelledby={label ? undefined : field?.labelId}
      aria-describedby={field?.describedBy}
      className={classNames("ui-segmented", className)}
    >
      {options.map((option) => (
        <label key={option.value} className="ui-segment">
          <input
            type="radio"
            className="ui-segment-input"
            name={name ?? generatedName}
            value={option.value}
            checked={option.value === value}
            disabled={disabled || option.disabled}
            onChange={() => onChange(option.value)}
          />
          {option.icon}
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
