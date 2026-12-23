import type { ServerConfig } from "@dididesk/protocol";
import { buttonClass, Button } from "@dididesk/ui";
import { useEffect } from "react";
import { auth, expectAuth } from "./api/auth.ts";
import { getServerConfig } from "./api/config.ts";
import { DeadEnd } from "./components/dead-end.tsx";
import { Link } from "./components/link.tsx";
import { ErrorNotice, Loading } from "./components/notice.tsx";
import { AppShell } from "./components/shell/app-shell.tsx";
import { MachinesProvider, useMachines } from "./lib/machines.tsx";
import { matchPage, type Page, usePathname } from "./lib/router.ts";
import { useResource } from "./lib/use-resource.ts";
import { useTask } from "./lib/use-task.ts";
import { Authorize } from "./screens/authorize.tsx";
import { Machines } from "./screens/machines/machines.tsx";
import { Pair } from "./screens/pair.tsx";
import { Settings } from "./screens/settings/settings.tsx";
import { SignIn } from "./screens/sign-in.tsx";
import { Viewer } from "./screens/viewer/viewer.tsx";

const TITLES: Record<Page["name"], string> = {
  machines: "Machines",
  pair: "Pair a machine",
  settings: "Settings",
  authorize: "Authorize this browser",
  viewer: "Remote screen",
  "not-found": "Page not found",
};

type User = { id: string; email: string };
type SignedInProps = { config: ServerConfig; user: User; onSignedOut: () => Promise<void> };

function PairScreen({ userId }: { userId: string }) {
  const { reload } = useMachines();
  return <Pair userId={userId} onPaired={() => void reload()} />;
}

function SignedIn({ config, user, onSignedOut }: SignedInProps) {
  const pathname = usePathname();
  const page = matchPage(pathname);
  const signOut = useTask();
  const leave = () =>
    void signOut.run(async () => {
      await expectAuth(auth.signOut());
      await onSignedOut();
    });

  if (page.name === "viewer") {
    return (
      <Viewer
        key={page.machineId}
        machineId={page.machineId}
        userId={user.id}
        routes={config.routes}
      />
    );
  }

  return (
    <MachinesProvider userId={user.id}>
      <AppShell name={config.name} email={user.email} pathname={pathname} onSignOut={leave}>
        {signOut.error ? <ErrorNotice message={signOut.error} /> : null}
        {page.name === "machines" ? (
          <Machines userId={user.id} selectedId={page.machineId} routes={config.routes} />
        ) : null}
        {page.name === "pair" ? <PairScreen userId={user.id} /> : null}
        {page.name === "authorize" ? (
          <Authorize key={page.machineId} machineId={page.machineId} userId={user.id} />
        ) : null}
        {page.name === "settings" ? (
          <Settings userId={user.id} email={user.email} onSignOut={leave} />
        ) : null}
        {page.name === "not-found" ? (
          <main className="page">
            <DeadEnd title="Page not found">
              <Link href="/" className={buttonClass({ variant: "primary" })}>
                Go to your machines
              </Link>
            </DeadEnd>
          </main>
        ) : null}
      </AppShell>
    </MachinesProvider>
  );
}

export function App() {
  const session = auth.useSession();
  const config = useResource(getServerConfig);
  const page = matchPage(usePathname()).name;
  const name = config.data?.name ?? "Dididesk";

  useEffect(() => {
    document.title = session.data ? `${TITLES[page]} - ${name}` : `Sign in - ${name}`;
  }, [name, page, session.data]);

  if (config.error) {
    return (
      <main className="boot">
        <ErrorNotice message={config.error} />
        <Button onClick={() => window.location.reload()}>Try again</Button>
      </main>
    );
  }
  if (!config.data || (!session.data && session.isPending)) {
    return (
      <main className="boot">
        <Loading label="Loading" />
      </main>
    );
  }
  if (session.data) {
    return <SignedIn config={config.data} user={session.data.user} onSignedOut={config.reload} />;
  }
  return <SignIn name={name} signupAllowed={config.data.signup} onSignupChanged={config.reload} />;
}
