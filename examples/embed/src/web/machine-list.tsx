import type { Access, Machine } from "../shared/api.ts";
import { removeMachine } from "./api.ts";
import { useTask } from "./use-task.ts";

type MachineListProps = {
  machines: Machine[];
  canConnect: boolean;
  onConnect: (machine: Machine, access: Access) => void;
  onRemoved: () => void;
};

export function MachineList({ machines, canConnect, onConnect, onRemoved }: MachineListProps) {
  const task = useTask();

  function remove(machine: Machine) {
    task.run(async () => {
      await removeMachine(machine.machineId);
      onRemoved();
    });
  }

  if (machines.length === 0) return <p>No computers yet.</p>;

  return (
    <>
      <ul className="machines">
        {machines.map((machine) => (
          <li key={machine.machineId} className="card">
            <strong>{machine.name}</strong>
            {canConnect ? (
              <>
                <button type="button" onClick={() => onConnect(machine, "control")}>
                  Control
                </button>
                <button type="button" onClick={() => onConnect(machine, "view")}>
                  Watch
                </button>
              </>
            ) : null}
            <button type="button" disabled={task.pending} onClick={() => remove(machine)}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      {task.error ? <p role="alert">{task.error}</p> : null}
    </>
  );
}
