import { type ComponentProps, useId } from "react";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type TextFieldProps = ComponentProps<typeof Input> & {
  label: string;
  hint?: string | undefined;
  error?: string | null;
};

export function TextField({ label, hint, error, ...input }: TextFieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        {...input}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? noteId : undefined}
      />
      {hint && !error ? <FieldDescription id={noteId}>{hint}</FieldDescription> : null}
      {error ? <FieldError id={noteId}>{error}</FieldError> : null}
    </Field>
  );
}
