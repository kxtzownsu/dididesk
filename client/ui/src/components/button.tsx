import type { ComponentProps, MouseEvent, ReactNode } from "react";
import { classNames } from "../lib/class-names";
import { BusyMark } from "./busy-mark";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export type ButtonStyle = {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  iconOnly?: boolean | undefined;
};

export type ButtonProps = ComponentProps<"button"> &
  ButtonStyle & {
    icon?: ReactNode;
    loading?: boolean | undefined;
  };

export function buttonClass({
  variant = "secondary",
  size = "md",
  iconOnly = false,
}: ButtonStyle = {}): string {
  return classNames(
    "ui-button",
    `ui-button-${variant}`,
    `ui-button-${size}`,
    iconOnly && "ui-button-icon-only",
  );
}

export function Button({
  variant,
  size,
  iconOnly,
  icon,
  loading = false,
  type,
  className,
  onClick,
  children,
  ...rest
}: ButtonProps) {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };
  return (
    <button
      {...rest}
      type={type === "submit" ? "submit" : type === "reset" ? "reset" : "button"}
      className={classNames(
        buttonClass({ variant, size, iconOnly }),
        loading && !icon && "ui-button-covered",
        className,
      )}
      aria-busy={loading || undefined}
      aria-disabled={loading ? true : rest["aria-disabled"]}
      onClick={handleClick}
    >
      {loading ? <BusyMark /> : icon}
      {children === undefined ? null : (
        <span className={iconOnly ? "ui-visually-hidden" : "ui-button-label"}>{children}</span>
      )}
    </button>
  );
}
