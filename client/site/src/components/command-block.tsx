import { Island } from "./island.tsx";

type Props = { id: string; commands: string; copyLabel: string };

export function CommandBlock({ id, commands, copyLabel }: Props) {
  return (
    <div className="code-block">
      <Island
        name="copy"
        id={`copy-${id}`}
        className="code-copy"
        props={{ value: commands, label: copyLabel, variant: "ghost", iconOnly: true }}
      />
      <pre>
        <code>{commands}</code>
      </pre>
    </div>
  );
}
