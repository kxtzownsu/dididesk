import { Logo } from "@dididesk/ui";
import { type SyntheticEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { auth, expectAuth } from "../api/auth.ts";
import { getServerConfig } from "../api/config.ts";
import { ErrorNotice } from "../components/notice.tsx";
import { CenteredCard } from "../components/page.tsx";
import { PendingButton } from "../components/pending-button.tsx";
import { TextField } from "../components/text-field.tsx";
import { UserFacingError } from "../lib/errors.ts";
import { formText } from "../lib/form-text.ts";
import { useTask } from "../lib/use-task.ts";

type Mode = "sign-in" | "sign-up";

type SignInProps = {
  name: string;
  signupAllowed: boolean;
  onSignupChanged: () => Promise<void>;
};

const SIGNUP_CLOSED = "Sign-up has closed on this server. Sign in with an existing account.";

export function SignIn({ name, signupAllowed, onSignupChanged }: SignInProps) {
  const [mode, setMode] = useState<Mode>("sign-in");
  const task = useTask();
  const creating = mode === "sign-up" && signupAllowed;

  async function createAccount(account: { email: string; password: string; name: string }) {
    try {
      await expectAuth(auth.signUp.email(account));
    } catch (cause) {
      if ((await getServerConfig()).signup) throw cause;
      setMode("sign-in");
      await onSignupChanged();
      throw new UserFacingError(SIGNUP_CLOSED);
    }
    await onSignupChanged();
  }

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = formText(form, "email").trim();
    const password = formText(form, "password");
    void task.run(() =>
      creating
        ? createAccount({ email, password, name: formText(form, "name").trim() })
        : expectAuth(auth.signIn.email({ email, password })),
    );
  }

  return (
    <>
      <Logo size={32} className="text-brand" />
      <CenteredCard scene="desk" title={creating ? "Create an account" : `Sign in to ${name}`}>
        <form className="grid gap-4" onSubmit={submit}>
          {creating ? <TextField label="Name" name="name" autoComplete="name" required /> : null}
          <TextField label="Email" name="email" type="email" autoComplete="username" required />
          <TextField
            key={mode}
            label="Password"
            name="password"
            type="password"
            autoComplete={creating ? "new-password" : "current-password"}
            placeholder={creating ? "At least 8 characters" : undefined}
            minLength={creating ? 8 : 1}
            required
          />
          {task.error ? <ErrorNotice message={task.error} /> : null}
          <PendingButton type="submit" pending={task.pending}>
            {creating ? "Create account" : "Sign in"}
          </PendingButton>
        </form>
      </CenteredCard>
      {signupAllowed ? (
        <Button
          variant="link"
          className="text-muted-foreground"
          onClick={() => {
            task.fail(null);
            setMode(creating ? "sign-in" : "sign-up");
          }}
        >
          {creating ? "Sign in instead" : "Create an account"}
        </Button>
      ) : null}
    </>
  );
}
