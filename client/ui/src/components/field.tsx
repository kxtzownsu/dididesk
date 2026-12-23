import { CircleAlert } from "lucide-react";
import { useId } from "react";
import type { ReactNode } from "react";
import { classNames } from "../lib/class-names";
import { FieldContext } from "./field-context";

export type FieldProps = {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  id?: string | undefined;
  className?: string | undefined;
  children: ReactNode;
};

export function Field({ label, hint, error, id, className, children }: FieldProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const labelId = `${controlId}-label`;
  const hintId = `${controlId}-hint`;
  const errorId = `${controlId}-error`;
  const invalid = Boolean(error);
  const describedBy = [hint && hintId, invalid && errorId].filter(Boolean).join(" ") || undefined;
  return (
    <FieldContext value={{ controlId, labelId, describedBy, invalid }}>
      <div className={classNames("ui-field", className)}>
        <label id={labelId} htmlFor={controlId} className="ui-field-label">
          {label}
        </label>
        {children}
        {hint ? (
          <p id={hintId} className="ui-field-hint">
            {hint}
          </p>
        ) : null}
        <div role="alert" className="ui-field-alert">
          {invalid ? (
            <p id={errorId} className="ui-field-error">
              <CircleAlert size={14} aria-hidden="true" />
              <span>{error}</span>
            </p>
          ) : null}
        </div>
      </div>
    </FieldContext>
  );
}
