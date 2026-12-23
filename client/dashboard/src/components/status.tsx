import { cn } from "cn";
import type { ReactNode } from "react";
import { Spinner } from "@/components/ui/spinner";

export type StatusTone = "ok" | "busy" | "warn" | "bad" | "idle";

const DOTS: Record<Exclude<StatusTone, "busy">, string> = {
  ok: "bg-online",
  warn: "bg-warning",
  bad: "bg-destructive",
  idle: "bg-muted-foreground",
};

type StatusProps = { tone: StatusTone; className?: string; children: ReactNode };

export function Status({ tone, className, children }: StatusProps) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm text-muted-foreground", className)}>
      {tone === "busy" ? (
        <Spinner role="presentation" aria-hidden="true" className="size-3" />
      ) : (
        <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", DOTS[tone])} />
      )}
      {children}
    </span>
  );
}
