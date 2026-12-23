import { type CSSProperties, type Ref, useId, useImperativeHandle } from "react";
import { RELEASE_KEYBOARD_SHORTCUT } from "./keyboard-release.ts";
import type { SessionState } from "./sdk.ts";
import { type UseRemoteDesktopOptions, useRemoteDesktop } from "./use-remote-desktop.ts";

export type RemoteDesktopHandle = {
  focus: () => void;
  requestPointerLock: () => void;
  reconnect: () => void;
};

export type RemoteDesktopProps = UseRemoteDesktopOptions & {
  label?: string | undefined;
  className?: string | undefined;
  ref?: Ref<RemoteDesktopHandle> | undefined;
};

const FILL: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%" };
const CONTAINER: CSSProperties = {
  position: "relative",
  width: "100%",
  height: "100%",
  overflow: "hidden",
};
const PICTURE: CSSProperties = { ...FILL, objectFit: "contain" };
const SCREEN_READER_ONLY: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  overflow: "hidden",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
};

const STATUS_TEXT: Record<SessionState["status"], string> = {
  connecting: "Connecting",
  connected: "Connected",
  reconnecting: "Reconnecting",
  closed: "Disconnected",
};

export function RemoteDesktop({
  label = "Remote screen",
  className,
  ref,
  ...options
}: RemoteDesktopProps) {
  const hintId = useId();
  const session = useRemoteDesktop(options);
  const { focus, requestPointerLock, reconnect } = session;

  useImperativeHandle(ref, () => ({ focus, requestPointerLock, reconnect }), [
    focus,
    requestPointerLock,
    reconnect,
  ]);

  return (
    <div className={className} style={CONTAINER}>
      <video ref={session.videoRef} style={PICTURE} aria-hidden="true" muted playsInline />
      <div
        ref={session.inputRef}
        style={FILL}
        role="application"
        aria-label={label}
        aria-describedby={hintId}
      />
      <span id={hintId} style={SCREEN_READER_ONLY}>
        Keys go to the remote computer. Press {RELEASE_KEYBOARD_SHORTCUT} to stop.
      </span>
      <span role="status" style={SCREEN_READER_ONLY}>
        {STATUS_TEXT[session.state.status]}
      </span>
    </div>
  );
}
