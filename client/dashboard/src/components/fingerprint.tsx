import { Inset } from "@dididesk/ui";

export function FingerprintCheck({ fingerprint }: { fingerprint: string }) {
  return (
    <Inset className="fingerprint-check">
      <p>This browser's fingerprint</p>
      <code className="fingerprint">{fingerprint}</code>
      <p className="quiet">
        Open the Dididesk settings on the Mac and compare it with the one shown there. If they
        differ, remove that access on the Mac.
      </p>
    </Inset>
  );
}
