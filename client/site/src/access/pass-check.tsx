import { Inset, Panel, PanelHeader, Status } from "@dididesk/ui";
import { Ticket } from "lucide-react";
import { useId, useState } from "react";
import { PASS_KINDS, type PassKind, PASSES } from "./passes.ts";

export function PassCheck() {
  const [kind, setKind] = useState<PassKind>("valid");
  const group = useId();
  const pass = PASSES[kind];
  const rows = [
    { id: "computer", term: "Computer", detail: pass.computer },
    { id: "browser", term: "Browser", detail: "The one that asked" },
    { id: "allows", term: "Allows", detail: pass.allows },
    { id: "expires", term: "Expires", detail: pass.expires },
  ];
  return (
    <Panel as="div" className="pass-check">
      <PanelHeader
        icon={<Ticket />}
        title="A signed pass for every connection"
        headingLevel={3}
        description="Hand your computer a pass and see what it does."
      />
      <div className="pass-check-body">
        <fieldset className="pass-options">
          <legend className="ui-visually-hidden">Pass to try</legend>
          {PASS_KINDS.map((option) => (
            <label key={option} className="pass-option">
              <input
                type="radio"
                name={group}
                value={option}
                checked={option === kind}
                onChange={() => setKind(option)}
              />
              {PASSES[option].label}
            </label>
          ))}
        </fieldset>
        <Inset className="pass">
          <dl>
            {rows.map(({ id, term, detail }) => (
              <div key={id} data-flaw={pass.flaw === id}>
                <dt>{term}</dt>
                <dd>{detail}</dd>
              </div>
            ))}
          </dl>
          <div className="pass-verdict" role="status">
            <Status tone={pass.accepted ? "ok" : "bad"}>
              {pass.accepted ? "Let in" : "Refused"}
            </Status>
            <p>{pass.reason}</p>
          </div>
        </Inset>
      </div>
    </Panel>
  );
}
