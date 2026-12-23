import { Page } from "../../components/page.tsx";
import { Account } from "./account.tsx";
import { Devices } from "./devices.tsx";
import { Projects } from "./projects.tsx";

export function Settings({ userId, email }: { userId: string; email: string }) {
  return (
    <Page title="Settings">
      <Account email={email} />
      <Devices userId={userId} />
      <Projects />
    </Page>
  );
}
