import { CopyButton, Inset } from "@dididesk/ui";

export function ServerAddress() {
  const address = window.location.origin;
  return (
    <Inset className="copy-row">
      <code>{address}</code>
      <CopyButton value={address} label="Copy address" />
    </Inset>
  );
}
