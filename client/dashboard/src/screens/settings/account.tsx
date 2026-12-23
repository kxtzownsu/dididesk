import { Button, Field, Input, Panel, PanelHeader, Status } from "@opendesk/ui";
import { User } from "lucide-react";
import { type SyntheticEvent, useState } from "react";
import { auth, expectAuth } from "../../api/auth.ts";
import { ErrorNotice } from "../../components/notice.tsx";
import { formText } from "../../lib/form-text.ts";
import { useTask } from "../../lib/use-task.ts";

export function Account({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const task = useTask();
  const [changed, setChanged] = useState(false);

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    setChanged(false);
    void task.run(async () => {
      await expectAuth(
        auth.changePassword({
          currentPassword: formText(form, "current"),
          newPassword: formText(form, "next"),
          revokeOtherSessions: true,
        }),
      );
      element.reset();
      setChanged(true);
    });
  }

  return (
    <Panel aria-label="Account">
      <PanelHeader
        title="Account"
        icon={<User size={16} />}
        actions={
          <Button size="sm" onClick={onSignOut}>
            Sign out
          </Button>
        }
      />
      <div className="panel-body">
        <p className="wrap">
          Signed in as <strong>{email}</strong>
        </p>
        <form className="form" onSubmit={submit}>
          <h3>Change password</h3>
          <Field label="Current password">
            <Input name="current" type="password" autoComplete="current-password" required />
          </Field>
          <Field
            label="New password"
            hint="At least 8 characters. Changing it signs you out everywhere else."
          >
            <Input name="next" type="password" autoComplete="new-password" minLength={8} required />
          </Field>
          {task.error ? <ErrorNotice message={task.error} /> : null}
          {changed ? (
            <p role="status">
              <Status tone="ok">Password changed</Status>
            </p>
          ) : null}
          <div className="actions">
            <Button type="submit" loading={task.pending}>
              Change password
            </Button>
          </div>
        </form>
      </div>
    </Panel>
  );
}
