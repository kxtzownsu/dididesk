import * as v from "valibot";

const Ready = v.object({ type: v.literal("server.ready"), hostOnline: v.boolean() });

export type Socket = {
  hostOnline: boolean;
  closed: Promise<number>;
  close: () => void;
};

export function openSignaling(
  origin: string,
  machineId: string,
  role: "host" | "viewer",
  token: string,
): Promise<Socket | null> {
  const url = `${origin.replace(/^http/, "ws")}/api/signal/${machineId}?role=${role}`;
  const socket = new WebSocket(url, ["opendesk.v1", `auth.${token}`]);
  const closed = new Promise<number>((resolve) => {
    socket.addEventListener("close", (event) => resolve(event.code));
  });
  return new Promise((resolve) => {
    socket.addEventListener("message", (event) => {
      const message = v.safeParse(Ready, JSON.parse(String(event.data)));
      if (!message.success) return;
      const { hostOnline } = message.output;
      resolve({ hostOnline, closed, close: () => socket.close() });
    });
    void closed.then(() => resolve(null));
  });
}
