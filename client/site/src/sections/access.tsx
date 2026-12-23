import { Panel, PanelHeader, Status } from "@opendesk/ui";
import { ArrowLeftRight, KeyRound } from "lucide-react";
import { Island } from "../components/island.tsx";
import { Section } from "../components/section.tsx";

const LOOKUP = "7K3QF";
const SIGNATURES = [
  { signer: "your computer", checker: "your browser" },
  { signer: "your browser", checker: "your computer" },
];
const SECRET = ["9M2XT", "W8RBC", "4HJ6N"];

export function Access() {
  return (
    <Section
      id="access"
      title="Your computer decides who gets in"
      lead="It keeps its own list of trusted keys. The server passes messages along, and it isn't on that list."
    >
      <div className="access-grid">
        <Panel as="div" className="pairing">
          <PanelHeader
            icon={<KeyRound />}
            title="Pair once with a code"
            headingLevel={3}
            description="Your computer shows a code that works once, for five minutes."
          />
          <div className="pairing-code">
            <div className="pairing-lookup">
              <span className="pairing-characters">{LOOKUP}</span>
              <p>The server sees this part, to find your computer.</p>
            </div>
            <div className="pairing-secret">
              <span className="pairing-characters">
                {SECRET.map((group) => (
                  <span key={group}>{group}</span>
                ))}
              </span>
              <p>
                This part is never sent. Your browser and your computer use it to prove themselves
                to each other.
              </p>
            </div>
          </div>
        </Panel>
        <Island name="pass" id="pass-check" className="access-pass" />
        <Panel as="div" className="both-ends">
          <PanelHeader
            icon={<ArrowLeftRight />}
            title="Both ends check each other"
            headingLevel={3}
          />
          <p>
            Your browser and your computer each sign the connection details. If something in between
            swaps them, both sides notice and refuse to connect.
          </p>
          <ul className="signatures">
            {SIGNATURES.map(({ signer, checker }) => (
              <li key={signer}>
                <span>
                  <strong>Signed by {signer}</strong>
                  Checked by {checker}
                </span>
                <Status tone="ok">Matches</Status>
              </li>
            ))}
          </ul>
          <p className="limit">
            <strong>What this can&apos;t cover.</strong> Whoever serves the web page can change its
            code. If you don&apos;t want to trust our server with that,{" "}
            <a href="#self-host">run your own</a>.
          </p>
        </Panel>
      </div>
    </Section>
  );
}
