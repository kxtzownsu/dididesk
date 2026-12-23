import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorNotice } from "../components/notice.tsx";
import { CenteredCard } from "../components/page.tsx";
import { PendingButton } from "../components/pending-button.tsx";
import { useTask } from "../lib/use-task.ts";

type CheckEmailProps = { description: string; resend: () => Promise<void>; onBack: () => void };

export function CheckEmail({ description, resend, onBack }: CheckEmailProps) {
  const [sentAgain, setSentAgain] = useState(false);
  const task = useTask();

  function sendAgain() {
    setSentAgain(false);
    void task.run(async () => {
      await resend();
      setSentAgain(true);
    });
  }

  return (
    <>
      <CenteredCard scene="horizon" title="Check your email" description={description} focusTitle>
        {task.error ? <ErrorNotice message={task.error} /> : null}
        <PendingButton variant="outline" pending={task.pending} onClick={sendAgain}>
          Send again
        </PendingButton>
        {sentAgain ? (
          <p role="status" className="text-center text-muted-foreground">
            Sent
          </p>
        ) : null}
      </CenteredCard>
      <Button variant="link" className="text-muted-foreground" onClick={onBack}>
        Back to sign in
      </Button>
    </>
  );
}
