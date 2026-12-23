import { buttonClass, DitherCanvas, Inset, Panel } from "@dididesk/ui";
import { Link } from "../../components/link.tsx";
import { ServerAddress } from "../../components/server-address.tsx";

export function NoMachines() {
  return (
    <Panel className="empty">
      <DitherCanvas scene="desk" className="scene scene-tall" />
      <div className="panel-body">
        <h2 className="display">No machines yet</h2>
        <p>A machine is a Mac you can control from here. It takes a few minutes to add one.</p>
        <ol className="steps">
          <li>
            <Inset>Install Dididesk on the Mac you want to control.</Inset>
          </li>
          <li>
            <Inset>Open it and set its server to the address below.</Inset>
          </li>
          <li>
            <Inset>It shows a pairing code that works for 5 minutes. Enter that code here.</Inset>
          </li>
        </ol>
        <ServerAddress />
        <div className="actions">
          <Link href="/pair" className={buttonClass({ variant: "primary", size: "lg" })}>
            Pair a machine
          </Link>
        </div>
      </div>
    </Panel>
  );
}
