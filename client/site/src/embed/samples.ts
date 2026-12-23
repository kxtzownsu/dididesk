export const PAGE_SAMPLE = `import { RemoteDesktop } from "@dididesk/react";

export function SupportSession({ machine }) {
  return (
    <RemoteDesktop
      serverUrl="https://desk.example.com"
      machineId={machine.id}
      hostKey={machine.hostKey}
      getGrant={async ({ viewerKey }) => {
        const answer = await fetch("/api/grant", {
          method: "POST",
          body: JSON.stringify({ machineId: machine.id, viewerKey }),
        });
        return answer.text();
      }}
    />
  );
}`;

export const SERVER_SAMPLE = `import { signGrant } from "@dididesk/grants";

const user = await requireUser(request);
const { machineId, viewerKey } = await request.json();
if (!user.canOpen(machineId)) return forbidden();

return new Response(
  await signGrant(projectKey, {
    sub: user.id,
    aud: machineId,
    vk: viewerKey,
    perm: ["view", "control"],
  }),
);`;
