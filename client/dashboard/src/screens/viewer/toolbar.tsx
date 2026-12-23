import { RELEASE_KEYBOARD_SHORTCUT } from "@opendesk/react";
import { Button, buttonClass, Select, Status, type StatusTone, Tooltip } from "@opendesk/ui";
import { ChartColumn, Eye, Maximize, Minimize, MousePointer2, Power } from "lucide-react";
import type { MouseEvent, Ref } from "react";
import { Link } from "../../components/link.tsx";
import { isQuality, QUALITIES, type Quality } from "./quality.ts";

export type ToolbarProps = {
  machineName: string;
  connection: string;
  tone: StatusTone;
  visible: boolean;
  exitRef: Ref<HTMLSpanElement>;
  viewOnly: boolean;
  canControl: boolean;
  quality: Quality;
  statsOpen: boolean;
  fullscreen: { active: boolean; supported: boolean; toggle: () => void };
  onViewOnly: (viewOnly: boolean) => void;
  onQuality: (quality: Quality) => void;
  onPointerLock: () => void;
  onStats: (open: boolean) => void;
  onDone: () => void;
};

export function Toolbar(props: ToolbarProps) {
  const { viewOnly, canControl, statsOpen, fullscreen, onDone } = props;
  const watching = viewOnly || !canControl;

  function thenReturnToScreen(action: () => void) {
    return (event: MouseEvent) => {
      action();
      if (event.detail > 0) onDone();
    };
  }

  return (
    <div
      className="toolbar"
      role="group"
      aria-label="Session controls"
      data-visible={props.visible}
    >
      <div className="toolbar-title">
        <strong>{props.machineName}</strong>
        <Status tone={props.tone}>{props.connection}</Status>
      </div>
      <div className="toolbar-controls">
        <Button
          variant="ghost"
          size="sm"
          icon={<Eye size={15} aria-hidden="true" />}
          aria-pressed={watching}
          disabled={!canControl}
          onClick={thenReturnToScreen(() => props.onViewOnly(!viewOnly))}
        >
          View only
        </Button>
        <Tooltip
          side="bottom"
          label="Send mouse movement instead of position. Press Esc to release."
        >
          <Button
            variant="ghost"
            size="sm"
            icon={<MousePointer2 size={15} aria-hidden="true" />}
            disabled={watching}
            onClick={props.onPointerLock}
          >
            Lock pointer
          </Button>
        </Tooltip>
        <Button
          variant="ghost"
          size="sm"
          icon={<ChartColumn size={15} aria-hidden="true" />}
          aria-pressed={statsOpen}
          onClick={thenReturnToScreen(() => props.onStats(!statsOpen))}
        >
          Stats
        </Button>
        {fullscreen.supported ? (
          <Button
            variant="ghost"
            size="sm"
            icon={
              fullscreen.active ? (
                <Minimize size={15} aria-hidden="true" />
              ) : (
                <Maximize size={15} aria-hidden="true" />
              )
            }
            onClick={thenReturnToScreen(fullscreen.toggle)}
          >
            {fullscreen.active ? "Exit full screen" : "Full screen"}
          </Button>
        ) : null}
        <Select
          className="toolbar-quality"
          aria-label="Quality limit"
          value={props.quality}
          onChange={(event) => {
            if (isQuality(event.target.value)) props.onQuality(event.target.value);
          }}
        >
          {Object.entries(QUALITIES).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
        <span ref={props.exitRef}>
          <Link href="/" className={buttonClass({ variant: "danger", size: "sm" })}>
            <Power size={15} aria-hidden="true" />
            <span className="ui-button-label">Disconnect</span>
          </Link>
        </span>
      </div>
      <p className="toolbar-hint">
        {RELEASE_KEYBOARD_SHORTCUT} moves the keyboard from the remote screen to these controls.
      </p>
    </div>
  );
}
