import { Ellipsis, Keyboard, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  Button,
  Dialog,
  Field,
  Input,
  Menu,
  Panel,
  Status,
  Toast,
  ToastRegion,
  Tooltip,
} from "../../src";
import { Row, Section } from "../section";

const ICON = { size: 16, "aria-hidden": true } as const;

export function Overlays() {
  const [dialog, setDialog] = useState<"rename" | "remove" | null>(null);
  const [toasts, setToasts] = useState<number[]>([]);
  const [sharp, setSharp] = useState(true);
  const close = () => setDialog(null);
  return (
    <Section title="Overlays and state">
      <Panel>
        <Row label="Status">
          <Status tone="ok">Ready</Status>
          <Status tone="busy">Connecting</Status>
          <Status tone="idle">Asleep</Status>
          <Status tone="warn">Needs permission</Status>
          <Status tone="bad">Blocked</Status>
        </Row>
        <Row label="Dialog">
          <Button onClick={() => setDialog("rename")}>Rename</Button>
          <Button variant="danger" onClick={() => setDialog("remove")}>
            Remove
          </Button>
        </Row>
        <Row label="Menu">
          <Menu
            label="Studio Mac"
            items={[
              { label: "Rename", icon: <Pencil {...ICON} />, onSelect: () => setDialog("rename") },
              { label: "Send Command Tab", icon: <Keyboard {...ICON} />, shortcut: "⌘⇥" },
              { label: "Open in a new tab", href: "#menu" },
              { label: "Restart", disabled: true },
              "separator",
              {
                label: "Remove",
                icon: <Trash2 {...ICON} />,
                tone: "danger",
                onSelect: () => setDialog("remove"),
              },
            ]}
          />
          <Menu
            label="View options"
            align="end"
            iconOnly
            variant="ghost"
            trigger={<Ellipsis {...ICON} />}
            items={[
              { label: "Sharp text", checked: sharp, onSelect: () => setSharp(true) },
              { label: "Smooth video", checked: !sharp, onSelect: () => setSharp(false) },
            ]}
          />
        </Row>
        <Row label="Tooltip">
          <Tooltip label="Sends the keys to the other computer">
            <Button>Capture keys</Button>
          </Tooltip>
          <Tooltip label="More" side="bottom">
            <Button iconOnly icon={<Ellipsis {...ICON} />} aria-label="More" />
          </Tooltip>
        </Row>
        <Row label="Toast">
          <Toast tone="ok" title="Studio Mac added" onDismiss={() => undefined}>
            It's ready to connect.
          </Toast>
          <Toast tone="warn">The network is slow, so the picture is less sharp.</Toast>
          <Toast tone="bad" title="Connection lost" action={<Button size="sm">Reconnect</Button>}>
            Studio Mac stopped answering.
          </Toast>
          <Toast>A new version is ready to install.</Toast>
          <Button onClick={() => setToasts((shown) => [...shown, Date.now()])}>Show a toast</Button>
        </Row>
      </Panel>
      <Dialog
        open={dialog === "rename"}
        onClose={close}
        title="Rename this computer"
        description="Everyone who can see it gets the new name."
        actions={
          <>
            <Button onClick={close}>Cancel</Button>
            <Button variant="primary" onClick={close}>
              Rename
            </Button>
          </>
        }
      >
        <Field label="Name">
          <Input defaultValue="Studio Mac" />
        </Field>
      </Dialog>
      <Dialog
        open={dialog === "remove"}
        onClose={close}
        role="alertdialog"
        size="sm"
        dismissible={false}
        title="Remove Studio Mac?"
        description="You'll need a new pairing code to add it again."
        actions={
          <>
            <Button onClick={close}>Keep it</Button>
            <Button variant="danger" onClick={close}>
              Remove
            </Button>
          </>
        }
      />
      <ToastRegion>
        {toasts.map((id) => (
          <Toast
            key={id}
            tone="ok"
            duration={5000}
            onDismiss={() => setToasts((shown) => shown.filter((other) => other !== id))}
          >
            Copied the pairing code.
          </Toast>
        ))}
      </ToastRegion>
    </Section>
  );
}
