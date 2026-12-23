import type { Machine } from "@opendesk/protocol";
import { Button, buttonClass, type ButtonStyle } from "@opendesk/ui";
import { Link } from "../../components/link.tsx";

type ConnectActionProps = { machine: Machine; authorized: boolean; style?: ButtonStyle };

export function ConnectAction({ machine, authorized, style }: ConnectActionProps) {
  if (!authorized) {
    return (
      <Link
        href={`/authorize/${machine.id}`}
        className={buttonClass(style)}
        aria-label={`Authorize this browser for ${machine.name}`}
      >
        Authorize browser
      </Link>
    );
  }
  if (!machine.online) {
    return (
      <Button {...style} disabled>
        Connect
      </Button>
    );
  }
  return (
    <Link
      href={`/connect/${machine.id}`}
      className={buttonClass(style)}
      aria-label={`Connect to ${machine.name}`}
    >
      Connect
    </Link>
  );
}
