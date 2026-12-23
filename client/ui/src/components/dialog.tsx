import { X } from "lucide-react";
import { useId, useLayoutEffect, useRef } from "react";
import type { ReactNode, SyntheticEvent } from "react";
import { classNames } from "../lib/class-names";
import { useBackdropPress } from "../lib/use-backdrop-press";
import { Button } from "./button";

export type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  size?: "sm" | "md" | "lg" | undefined;
  role?: "dialog" | "alertdialog" | undefined;
  dismissible?: boolean | undefined;
  className?: string | undefined;
};

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  actions,
  size = "md",
  role = "dialog",
  dismissible = true,
  className,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const closedHere = useRef(false);
  const id = useId();
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    closedHere.current = false;
    dialog.showModal();
    return () => {
      closedHere.current = true;
      dialog.close();
    };
  }, [open]);

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    if (dismissible) onClose();
  };

  const handleClose = (event: SyntheticEvent<HTMLDialogElement>) => {
    const dialog = event.currentTarget;
    if (event.target !== dialog || closedHere.current || dialog.open) return;
    if (dismissible) onClose();
    else dialog.showModal();
  };

  useBackdropPress(ref, open && dismissible, onClose);

  return (
    <dialog
      ref={ref}
      role={role}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      className={classNames("ui-dialog", `ui-dialog-${size}`, className)}
      onCancel={handleCancel}
      onClose={handleClose}
    >
      {open ? (
        <div className="ui-dialog-body">
          <header className="ui-dialog-header">
            <div>
              <h2 id={titleId} className="ui-dialog-title">
                {title}
              </h2>
              {description ? (
                <p id={descriptionId} className="ui-dialog-description">
                  {description}
                </p>
              ) : null}
            </div>
          </header>
          {children}
          {actions ? <footer className="ui-dialog-actions">{actions}</footer> : null}
          {dismissible ? (
            <Button
              variant="ghost"
              size="sm"
              iconOnly
              icon={<X size={16} aria-hidden="true" />}
              className="ui-dialog-close"
              onClick={onClose}
            >
              Close
            </Button>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
