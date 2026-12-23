import { Panel } from "@dididesk/ui";
import type { ReactNode } from "react";

type Props = {
  id: string;
  title: string;
  line: ReactNode;
  action?: ReactNode;
  children: ReactNode;
};

export function Card({ id, title, line, action, children }: Props) {
  return (
    <Panel id={id} className="card" aria-labelledby={`${id}-title`}>
      <header className="card-heading">
        <h2 id={`${id}-title`}>{title}</h2>
        <p>{line}</p>
        {action && <div className="card-action">{action}</div>}
      </header>
      {children}
    </Panel>
  );
}
