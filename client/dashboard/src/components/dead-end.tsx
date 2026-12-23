import { DitherCanvas, type DitherScene, Panel } from "@opendesk/ui";
import type { ReactNode } from "react";

type DeadEndProps = { title: string; scene?: DitherScene; children: ReactNode };

export function DeadEnd({ title, scene = "horizon", children }: DeadEndProps) {
  return (
    <Panel className="dead-end">
      <DitherCanvas scene={scene} seed={title} className="scene" />
      <div className="panel-body">
        <h1>{title}</h1>
        {children}
      </div>
    </Panel>
  );
}
