import { Inset, Panel, PanelHeader } from "@dididesk/ui";
import type { ReactNode } from "react";
import { highlight } from "../embed/highlight.ts";
import { Island } from "./island.tsx";

type Props = { id: string; icon: ReactNode; title: string; code: string };

export function CodeBlock({ id, icon, title, code }: Props) {
  return (
    <Panel as="div" className="code-block">
      <PanelHeader
        icon={icon}
        title={title}
        headingLevel={3}
        actions={<Island name="copy" id={`copy-${id}`} props={{ value: code, variant: "ghost" }} />}
      />
      <Inset className="code">
        <pre>
          <code>
            {highlight(code).map(({ kind, text, at }) =>
              kind === "plain" ? (
                text
              ) : (
                <span key={at} className={`code-${kind}`}>
                  {text}
                </span>
              ),
            )}
          </code>
        </pre>
      </Inset>
    </Panel>
  );
}
