import type { ReactNode } from "react";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type SectionProps = { title: string; action?: ReactNode; children: ReactNode };

export function Section({ title, action, children }: SectionProps) {
  return (
    <Card>
      <CardHeader className="min-h-7 items-center">
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
        {action ? <CardAction className="row-span-1 self-center">{action}</CardAction> : null}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">{children}</CardContent>
    </Card>
  );
}
