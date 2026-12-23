import { PAIRING_CODE_LENGTH } from "@opendesk/protocol";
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
import { KeyRound, ListOrdered } from "lucide-react";
import { type SyntheticEvent, useEffect, useEffectEvent, useRef, useState } from "react";
import { CodeField } from "../components/code-field.tsx";
import { FingerprintCheck } from "../components/fingerprint.tsx";
import { Link } from "../components/link.tsx";
import { ErrorNotice, Loading } from "../components/notice.tsx";
import { PageHeader } from "../components/page-header.tsx";
import { ServerAddress } from "../components/server-address.tsx";
import { codeProblem, formatCodeInput } from "../lib/code-input.ts";
import { PLATFORM_NAMES } from "../lib/format.ts";
import { useTask } from "../lib/use-task.ts";
import { type PairedMachine, type Pairing, pairMachine, previewPairing } from "../sdk.ts";

type Step =
  { name: "enter" } | { name: "confirm"; machine: PairedMachine } | ({ name: "done" } & Pairing);

function codeFromFragment(): string {
  const fragment = window.location.hash.slice(1);
  return formatCodeInput(fragment, fragment.length).value;
}

function HowItWorks() {
  return (
    <Panel>
      <PanelHeader title="Where to find the code" icon={<ListOrdered size={16} />} />
      <div className="panel-body">
        <ol className="steps">
          <li>
            <Inset>Open OpenDesk on the Mac you want to control.</Inset>
          </li>
          <li>
            <Inset>Point it at this server.</Inset>
          </li>
          <li>
            <Inset>Enter the code it shows within 5 minutes.</Inset>
          </li>
        </ol>
        <ServerAddress />
      </div>
    </Panel>
  );
}

function MachineCard({ machine }: { machine: PairedMachine }) {
  return (
    <div className="machine-card">
      <DitherThumb seed={machine.machineId} size={72} />
      <div>
        <p className="display">{machine.name}</p>
        <p className="quiet">{PLATFORM_NAMES[machine.platform]}</p>
      </div>
    </div>
  );
}

export function Pair({ userId, onPaired }: { userId: string; onPaired: () => void }) {
  const [code, setCode] = useState(codeFromFragment);
  const [step, setStep] = useState<Step>({ name: "enter" });
  const task = useTask();
  const openedFromLink = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);

  function find(value: string) {
    const problem = codeProblem(value, PAIRING_CODE_LENGTH);
    if (problem) {
      task.fail(problem);
      return;
    }
    void task.run(async () => {
      setStep({ name: "confirm", machine: await previewPairing(value) });
    });
  }

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    find(code);
  }

  const findFromLink = useEffectEvent(() => {
    if (code) find(code);
  });

  useEffect(() => {
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    if (openedFromLink.current) return;
    openedFromLink.current = true;
    findFromLink();
  }, []);

  useEffect(() => {
    if (step.name !== "enter") heading.current?.focus();
  }, [step.name]);

  const title =
    step.name === "enter"
      ? "Pair a machine"
      : step.name === "confirm"
        ? `Pair ${step.machine.name}?`
        : `${step.machine.name} is paired`;

  return (
    <main className="page">
      <PageHeader
        title={title}
        headingRef={heading}
        summary={
          step.name === "enter"
            ? "Enter the code that OpenDesk shows on the Mac you want to control."
            : null
        }
      />
      <div className="columns columns-halves">
        <div className="column">
          {step.name === "enter" ? (
            <>
              <Panel>
                <PanelHeader title="Pairing code" icon={<KeyRound size={16} />} />
                <form className="panel-body" onSubmit={submit} noValidate>
                  <CodeField
                    label="Pairing code"
                    hint="20 characters. Paste it or type it, with or without dashes."
                    value={code}
                    error={task.error}
                    onChange={(value) => {
                      setCode(value);
                      task.fail(null);
                    }}
                  />
                  {task.pending ? <Loading label="Checking the code" /> : null}
                  <div className="actions">
                    <Button type="submit" variant="primary" loading={task.pending}>
                      Find machine
                    </Button>
                  </div>
                </form>
              </Panel>
              <HowItWorks />
            </>
          ) : null}
          {step.name === "confirm" ? (
            <Panel>
              <div className="panel-body">
                <MachineCard machine={step.machine} />
                <Status tone="ok">The code checks out</Status>
                <p>Pair it only if you can see this code on a Mac that you trust.</p>
                {task.error ? <ErrorNotice message={task.error} /> : null}
                <div className="actions">
                  <Button
                    variant="primary"
                    loading={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        const pairing = await pairMachine(userId, code);
                        setStep({ name: "done", ...pairing });
                        onPaired();
                      })
                    }
                  >
                    Pair this machine
                  </Button>
                  <Button
                    onClick={() => {
                      task.fail(null);
                      setStep({ name: "enter" });
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </Panel>
          ) : null}
          {step.name === "done" ? (
            <Panel>
              <div className="panel-body">
                <MachineCard machine={step.machine} />
                <Status tone="ok">Paired</Status>
                <FingerprintCheck fingerprint={step.fingerprint} />
                <Inset raised>
                  The Mac is now showing a <strong>recovery code</strong>. Save it somewhere safe:
                  you need it to use this machine from another browser, and it is shown only once.
                </Inset>
                <div className="actions">
                  <Link
                    href={`/connect/${step.machine.machineId}`}
                    className={buttonClass({ variant: "primary" })}
                  >
                    Connect
                  </Link>
                  <Link href="/" className={buttonClass()}>
                    Back to machines
                  </Link>
                </div>
              </div>
            </Panel>
          ) : null}
        </div>
        <Panel className="scene-panel">
          <DitherCanvas
            scene={step.name === "done" ? "doorway" : "pointer"}
            className="scene scene-fill"
          />
        </Panel>
      </div>
    </main>
  );
}
