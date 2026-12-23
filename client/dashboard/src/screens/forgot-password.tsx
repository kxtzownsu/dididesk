import type { SyntheticEvent } from "react";
import { Button } from "@/components/ui/button";
import { auth, expectAuth } from "../api/auth.ts";
import { ErrorNotice } from "../components/notice.tsx";
import { CenteredCard } from "../components/page.tsx";
import { PendingButton } from "../components/pending-button.tsx";
import { TextField } from "../components/text-field.tsx";
import { formText } from "../lib/form-text.ts";
import { useTask } from "../lib/use-task.ts";

type ForgotPasswordProps = { onSent: (email: string) => void; onBack: () => void };

export const requestReset = (email: string) => expectAuth(auth.requestPasswordReset({ email }));

export function ForgotPassword({ onSent, onBack }: ForgotPasswordProps) {
  const task = useTask();

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = formText(new FormData(event.currentTarget), "email").trim();
    void task.run(async () => {
      await requestReset(email);
      onSent(email);
    });
  }

  return (
    <>
      <CenteredCard scene="desk" title="Reset your password" focusTitle>
        <form className="grid gap-4" onSubmit={submit}>
          <TextField label="Email" name="email" type="email" autoComplete="username" required />
          {task.error ? <ErrorNotice message={task.error} /> : null}
          <PendingButton type="submit" pending={task.pending}>
            Send link
          </PendingButton>
        </form>
      </CenteredCard>
      <Button variant="link" className="text-muted-foreground" onClick={onBack}>
        Back to sign in
      </Button>
    </>
  );
}
