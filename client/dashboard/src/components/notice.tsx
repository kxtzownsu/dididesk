import { CircleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Alert, AlertAction, AlertTitle } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";

export function ErrorNotice({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <Alert variant="destructive">
      <CircleAlert aria-hidden="true" />
      <AlertTitle className="font-normal">{message}</AlertTitle>
      {action ? <AlertAction>{action}</AlertAction> : null}
    </Alert>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <div className="flex justify-center py-10 text-muted-foreground">
      <Spinner className="size-5" aria-label={label} />
    </div>
  );
}
