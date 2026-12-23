import type { Route } from "@opendesk/react";
import { Button, buttonClass } from "@opendesk/ui";
import { useCallback } from "react";
import { listMachines } from "../../api/machines.ts";
import { DeadEnd } from "../../components/dead-end.tsx";
import { Link } from "../../components/link.tsx";
import { ErrorNotice, Loading } from "../../components/notice.tsx";
import { useResource } from "../../lib/use-resource.ts";
import { viewerCredentials } from "../../sdk.ts";
import { RemoteSession } from "./remote-session.tsx";

type ViewerProps = { machineId: string; userId: string; routes: readonly Route[] };

export function Viewer({ machineId, userId, routes }: ViewerProps) {
  const load = useCallback(async () => {
    const [machines, credentials] = await Promise.all([
      listMachines(),
      viewerCredentials(userId, machineId),
    ]);
    return { machine: machines.find((entry) => entry.id === machineId), credentials };
  }, [machineId, userId]);
  const { data, error, reload } = useResource(load);

  if (data?.machine && data.credentials) {
    return <RemoteSession machine={data.machine} credentials={data.credentials} routes={routes} />;
  }

  return (
    <main className="boot">
      {error ? (
        <>
          <ErrorNotice message={error} />
          <Button onClick={() => void reload()}>Try again</Button>
        </>
      ) : null}
      {!data && !error ? <Loading label="Loading" /> : null}
      {data && !data.machine ? (
        <DeadEnd title="That machine isn't in your account">
          <Link href="/" className={buttonClass({ variant: "primary" })}>
            Back to machines
          </Link>
        </DeadEnd>
      ) : null}
      {data?.machine && !data.credentials ? (
        <DeadEnd title="Authorize this browser first" scene="doorway">
          <p>It hasn't been trusted by {data.machine.name} yet.</p>
          <div className="actions">
            <Link href={`/authorize/${machineId}`} className={buttonClass({ variant: "primary" })}>
              Authorize this browser
            </Link>
            <Link href="/" className={buttonClass()}>
              Back to machines
            </Link>
          </div>
        </DeadEnd>
      ) : null}
    </main>
  );
}
