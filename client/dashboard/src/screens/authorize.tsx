import { type Machine, RECOVERY_CODE_LENGTH } from "@opendesk/protocol";
import {
  Button,
  buttonClass,
  DitherCanvas,
  DitherThumb,
  Inset,
  Panel,
  PanelHeader,
  Status,
} from "@opendesk/ui";
import { ShieldCheck } from "lucide-react";
import { type SyntheticEvent, useState } from "react";
import { CodeField } from "../components/code-field.tsx";
import { FingerprintCheck } from "../components/fingerprint.tsx";
import { Link } from "../components/link.tsx";
import { ErrorNotice, Loading } from "../components/notice.tsx";
import { PageHeader } from "../components/page-header.tsx";
import { codeProblem } from "../lib/code-input.ts";
import { useMachines } from "../lib/machines.tsx";
import { useTask } from "../lib/use-task.ts";
import { authorizeBrowser } from "../sdk.ts";

function RecoveryForm({ machine, userId }: { machine: Machine; userId: string }) {
  const [code, setCode] = useState("");
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  const task = useTask();
  const { reload } = useMachines();

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = codeProblem(code, RECOVERY_CODE_LENGTH);
    if (problem) {
      task.fail(problem);
      return;
    }
    void task.run(async () => {
      setFingerprint(await authorizeBrowser(userId, machine, code));
      await reload();
    });
  }

  if (fingerprint) {
    return (
      <Panel>
        <div className="panel-body">
          <Status tone="ok">Authorized</Status>
          <p role="status">This browser can now connect to {machine.name}.</p>
          <FingerprintCheck fingerprint={fingerprint} />
          <div className="actions">
            <Link href={`/connect/${machine.id}`} className={buttonClass({ variant: "primary" })}>
              Connect
            </Link>
            <Link href="/" className={buttonClass()}>
              Back to machines
            </Link>
          </div>
        </div>
      </Panel>
    );
  }

  return (
    <Panel>
      <PanelHeader
        title={machine.name}
        icon={<DitherThumb seed={machine.id} size={28} />}
        actions={
          <Status tone={machine.online ? "ok" : "idle"}>
            {machine.online ? "Online" : "Offline"}
          </Status>
        }
      />
      <form className="panel-body" onSubmit={submit} noValidate>
        <CodeField
          label="Recovery code"
          hint="26 characters. The Mac has to be on."
          value={code}
          error={task.error}
          onChange={(value) => {
            setCode(value);
            task.fail(null);
          }}
        />
        {task.pending ? <Loading label={`Asking ${machine.name}`} /> : null}
        <div className="actions">
          <Button type="submit" variant="primary" loading={task.pending}>
            Authorize this browser
          </Button>
          <Link href="/" className={buttonClass()}>
            Cancel
          </Link>
        </div>
      </form>
    </Panel>
  );
}

export function Authorize({ machineId, userId }: { machineId: string; userId: string }) {
  const { data, error } = useMachines();
  const machine = data?.machines.find((entry) => entry.id === machineId);

  return (
    <main className="page">
      <PageHeader
        title="Authorize this browser"
        summary="Let this browser connect to a machine that was paired from somewhere else."
      />
      {error ? <ErrorNotice message={error} /> : null}
      <div className="columns columns-halves">
        <div className="column">
          {!data && !error ? <Loading label="Loading" /> : null}
          {data && !machine ? (
            <Panel>
              <div className="panel-body">
                <p>That machine isn't in your account.</p>
                <Link href="/" className="text-link">
                  Go to your machines
                </Link>
              </div>
            </Panel>
          ) : null}
          {machine ? <RecoveryForm machine={machine} userId={userId} /> : null}
          <Panel>
            <PanelHeader title="About the recovery code" icon={<ShieldCheck size={16} />} />
            <div className="panel-body">
              <Inset>The Mac showed it once, right after you paired it.</Inset>
              <Inset>It stays in this browser and is never sent to the server.</Inset>
            </div>
          </Panel>
        </div>
        <Panel className="scene-panel">
          <DitherCanvas scene="doorway" seed={machineId} className="scene scene-fill" />
        </Panel>
      </div>
    </main>
  );
}
