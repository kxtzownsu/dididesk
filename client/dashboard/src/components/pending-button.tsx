import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

type PendingButtonProps = ComponentProps<typeof Button> & { pending: boolean };

export function PendingButton({ pending, children, ...rest }: PendingButtonProps) {
  return (
    <Button {...rest} disabled={pending} aria-busy={pending}>
      {pending ? <Spinner role="presentation" aria-hidden="true" /> : null}
      {children}
    </Button>
  );
}
