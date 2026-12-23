import { Status, Toast } from "@dididesk/ui";
import type { ReactNode } from "react";

export function ErrorNotice({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <Toast tone="bad" action={action} className="notice">
      {message}
    </Toast>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <p className="loading" role="status">
      <Status tone="busy">{label}</Status>
    </p>
  );
}
