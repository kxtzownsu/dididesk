import { useId } from "react";
import type { ChangeEvent, ComponentProps, ReactNode } from "react";
import { classNames } from "../lib/class-names";

export type SwitchProps = Omit<ComponentProps<"input">, "type" | "role" | "children"> & {
  label?: ReactNode;
  description?: ReactNode;
  onCheckedChange?: ((checked: boolean) => void) | undefined;
};

const SWITCH_TYPE = { type: "checkbox", role: "switch" } as const;

export function Switch({
  label,
  description,
  onCheckedChange,
  onChange,
  className,
  ...rest
}: SwitchProps) {
  const generatedId = useId();
  const descriptionId = `${generatedId}-description`;
  const describedBy = [rest["aria-describedby"], description && descriptionId]
    .filter(Boolean)
    .join(" ");
  const id = rest.id ?? generatedId;
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onChange?.(event);
    onCheckedChange?.(event.currentTarget.checked);
  };
  const input = (
    <input
      {...rest}
      id={id}
      aria-describedby={describedBy || undefined}
      {...SWITCH_TYPE}
      className="ui-switch"
      onChange={handleChange}
    />
  );
  if (!label) return input;
  return (
    <div className={classNames("ui-switch-row", className)}>
      <div className="ui-switch-text">
        <label htmlFor={id} className="ui-switch-label">
          {label}
        </label>
        {description ? (
          <p id={descriptionId} className="ui-switch-description">
            {description}
          </p>
        ) : null}
      </div>
      {input}
    </div>
  );
}
