import { PageHeader } from "../../components/page-header.tsx";
import { Account } from "./account.tsx";
import { Devices } from "./devices.tsx";
import { Projects } from "./projects.tsx";

type SettingsProps = { userId: string; email: string; onSignOut: () => void };

export function Settings({ userId, email, onSignOut }: SettingsProps) {
  return (
    <main className="page">
      <PageHeader title="Settings" />
      <div className="columns columns-halves">
        <div className="column">
          <Devices userId={userId} />
          <Account email={email} onSignOut={onSignOut} />
        </div>
        <div className="column">
          <Projects />
        </div>
      </div>
    </main>
  );
}
