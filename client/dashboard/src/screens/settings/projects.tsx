import { Token } from "@opendesk/protocol";
import { Button, Field, Inset, Input, Panel, PanelHeader } from "@opendesk/ui";
import { Blocks } from "lucide-react";
import { type SyntheticEvent, useState } from "react";
import { is } from "valibot";
import { RequestError } from "../../api/http.ts";
import { listProjects, registerProject, removeProject } from "../../api/projects.ts";
import { ErrorNotice } from "../../components/notice.tsx";
import { UserFacingError } from "../../lib/errors.ts";
import { formText } from "../../lib/form-text.ts";
import { useResource } from "../../lib/use-resource.ts";
import { useTask } from "../../lib/use-task.ts";
import { keyFingerprint } from "../../sdk.ts";
import { KeyList } from "./key-list.tsx";

type Added = { name: string; fingerprint: string };

const REFUSED_PROOF =
  "The server didn't accept this proof. It may have expired: run the key script again with this server's address, and paste the new one.";

async function loadProjects() {
  const projects = await listProjects();
  return Promise.all(
    projects.map(async ({ key, name, createdAt }) => ({
      key,
      name,
      fingerprint: await keyFingerprint(key),
      createdAt,
    })),
  );
}

function sentence(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

async function addProject(proof: string, name: string): Promise<Added> {
  try {
    const project = await registerProject(proof, name);
    return { name: project.name, fingerprint: await keyFingerprint(project.key) };
  } catch (cause) {
    if (!(cause instanceof RequestError)) throw cause;
    if (cause.code === "bad-request") {
      throw new UserFacingError(REFUSED_PROOF);
    }
    if (cause.code === "conflict") throw new UserFacingError(sentence(cause.message));
    throw cause;
  }
}

export function Projects() {
  const { data, error, reload } = useResource(loadProjects);
  const [proofError, setProofError] = useState<string | null>(null);
  const [added, setAdded] = useState<Added | null>(null);
  const task = useTask();

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const name = formText(form, "name").trim();
    const proof = formText(form, "proof").trim();
    setAdded(null);
    if (!is(Token, proof)) {
      setProofError("Paste the whole proof: one long line in three parts separated by dots.");
      return;
    }
    setProofError(null);
    void task.run(async () => {
      setAdded(await addProject(proof, name));
      element.reset();
      await reload();
    });
  }

  return (
    <Panel aria-label="Projects">
      <PanelHeader
        title="Projects"
        description="To embed OpenDesk in your own app, register the key your backend signs with."
        icon={<Blocks size={16} />}
      />
      {error ? <ErrorNotice message={error} /> : null}
      {data?.length ? (
        <KeyList
          entries={data}
          removeWarning={() => "This server will refuse requests signed with its key."}
          onRemove={async (entry) => {
            await removeProject(entry.key);
            setAdded(null);
            await reload();
          }}
        />
      ) : null}
      <form className="panel-body form" onSubmit={submit}>
        <Field label="Project name">
          <Input name="name" maxLength={64} required />
        </Field>
        <Field
          label="Key proof"
          hint="Run your backend's key script and paste the proof it prints. It works for 5 minutes. Never paste the private key."
          error={proofError}
        >
          <Input name="proof" mono autoComplete="off" spellCheck={false} required />
        </Field>
        {task.error ? <ErrorNotice message={task.error} /> : null}
        {added ? (
          <Inset role="status" className="fingerprint-check">
            <p>Added {added.name}. Its fingerprint is</p>
            <code className="fingerprint">{added.fingerprint}</code>
          </Inset>
        ) : null}
        <div className="actions">
          <Button type="submit" loading={task.pending}>
            Register project
          </Button>
        </div>
      </form>
    </Panel>
  );
}
