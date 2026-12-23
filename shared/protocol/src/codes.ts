import * as v from "valibot";

export const RejectCode = v.picklist([
  "unauthorized",
  "busy",
  "capture-unavailable",
  "unsupported-codec",
  "internal",
]);
export type RejectCode = v.InferOutput<typeof RejectCode>;

export const EndCode = v.picklist([
  "viewer-left",
  "host-stopped",
  "replaced",
  "host-disconnected",
  "access-removed",
  "route-failed",
  "tampered",
  "internal",
]);
export type EndCode = v.InferOutput<typeof EndCode>;

export const ServerErrorCode = v.picklist([
  "bad-message",
  "host-offline",
  "route-unavailable",
  "relay-limit",
  "rate-limited",
  "internal",
]);
export type ServerErrorCode = v.InferOutput<typeof ServerErrorCode>;

export const NoticeCode = v.picklist([
  "screen-permission-missing",
  "input-permission-missing",
  "display-changed",
]);
export type NoticeCode = v.InferOutput<typeof NoticeCode>;
