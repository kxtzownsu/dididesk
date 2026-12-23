import { Button, DitherCanvas, Field, Input, Panel } from "@opendesk/ui";
import { type SyntheticEvent, useState } from "react";
import { auth, expectAuth } from "../api/auth.ts";
import { getServerConfig } from "../api/config.ts";
import { ErrorNotice } from "../components/notice.tsx";
import { Brand } from "../components/shell/sidebar.tsx";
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
    <main className="signin">
      <Panel className="signin-scene">
        <DitherCanvas scene="desk" className="scene scene-fill" />
        <div className="signin-caption">
          <p className="display">Your computers, from any browser</p>
        </div>
      </Panel>
      <div className="signin-side">
        <Brand name={name} />
        <Panel>
          <div className="panel-body">
            <h1>{creating ? "Create an account" : "Sign in"}</h1>
            <form className="form" onSubmit={submit}>
              {creating ? (
                <Field label="Name">
                  <Input name="name" autoComplete="name" required />
                </Field>
              ) : null}
              <Field label="Email">
                <Input name="email" type="email" autoComplete="username" required />
              </Field>
              <Field
                key={mode}
                label="Password"
                hint={creating ? "At least 8 characters." : undefined}
              >
                <Input
                  name="password"
                  type="password"
                  autoComplete={creating ? "new-password" : "current-password"}
                  minLength={creating ? 8 : 1}
                  required
                />
              </Field>
              {task.error ? <ErrorNotice message={task.error} /> : null}
              <Button type="submit" variant="primary" size="lg" loading={task.pending}>
                {creating ? "Create account" : "Sign in"}
              </Button>
            </form>
          </div>
        </Panel>
        {signupAllowed ? (
          <p className="signin-switch">
            {creating ? "Already have an account?" : "New here?"}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                task.fail(null);
                setMode(creating ? "sign-in" : "sign-up");
              }}
            >
              {creating ? "Sign in instead" : "Create an account"}
            </Button>
          </p>
        ) : null}
      </div>
    </main>
  );
}
