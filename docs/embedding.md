# Embedding Dididesk

Your app keeps its own accounts and its own idea of who has paid. Dididesk only asks your backend for a short-lived signed grant each time a browser wants to see a computer, so the whole integration is a key pair, a pairing call, one grant endpoint and a `<RemoteDesktop>` element. [`examples/embed`](../examples/embed) is a complete site that does all of it, and every TypeScript sample below is copied from it.

## Run the example

You need [Bun](https://bun.sh), an Dididesk server ([self-hosted](self-hosting.md) or on [Cloudflare](../README.md#hosted-on-cloudflare)) and a computer running the [host app](../README.md#the-host-app).

```sh
bun install
cd examples/embed
cp .env.example .env
bun run key
```

`bun run key` prints an `DIDIDESK_PROJECT_KEY=` line and, separately, the matching public key and its fingerprint. Put the line into `.env`, set `DIDIDESK_URL` to your server, register the public key as described below, then run `bun run start` and open `http://localhost:3000`. There are two demo users in [`src/accounts.ts`](../examples/embed/src/accounts.ts): `ada` has a paid plan and `grace` doesn't. The login is deliberately minimal, so don't copy it into a real product.

## What stays on your backend

- **The project's private key.** Whoever has it can see and control every computer paired with your project, so it belongs in a secret store and never in the browser bundle.
- **The plan check.** Dididesk has no idea what your users pay for, it just trusts what you sign.
- **Which user owns which computer.** The server and the host check that a grant is signed by your key and names that computer, and nothing more. If your endpoint signs for whatever `machineId` the browser sends, any of your users can reach anyone's computer.
- **Each computer's host key.** The browser uses it to check that it reached the real computer, and you get it from pairing.

## Register the project's public key

Sign in to your Dididesk dashboard, open Settings, and under Projects paste the public key. The project belongs to that dashboard account, and removing it removes every computer paired with it, so use an account your team controls.

Every computer shows the fingerprint of whoever was given access, something like `ABCD-EFGH-JKMN`. Publish yours where your users can compare it.

## Pair a computer

The host app shows a single-use code that lasts five minutes. Your user types it into your page, and your backend claims it with a token signed by the project key:

```ts
async function authorize({ projectKey, didiDeskOrigin }: Config, userId: string): Promise<string> {
  const token = await signProjectToken(projectKey, { aud: didiDeskOrigin, sub: userId });
  return `Bearer ${token}`;
}

export async function pairMachine(
  config: Config,
  userId: string,
  code: string,
): Promise<PairedMachine> {
  return claimPairing({
    serverUrl: config.didiDeskOrigin,
    code,
    issuer: { key: config.projectKey.publicKey, kind: "project" },
    authorization: await authorize(config, userId),
  });
}
```

`aud` has to be your server's public origin, exactly as the server is configured with it. The result holds `machineId`, `hostKey`, `name` and `platform`, and you should store all four against the user. Take `hostKey` from this result and not from a later `GET /api/machines`, because `claimPairing` has checked it against a secret in the code that the server never sees.

That secret passes through your page and your backend, so don't log pairing codes. The server also allows 20 code lookups a minute for your whole project, which means you should limit your own pairing route per user before one person can use up everyone's allowance.

Machines paired by a project have no recovery code. Your backend signs every grant, so there's nothing for a new browser to recover.

## Sign grants

A grant names one computer, one browser session key, what it may do and when it expires:

```ts
export function signViewerGrant(
  projectKey: SigningKey,
  { userId, machineId, viewerKey, access }: ViewerGrant,
): Promise<string> {
  return signGrant(
    projectKey,
    {
      sub: userId,
      aud: machineId,
      vk: viewerKey,
      perm: access === "control" ? ["view", "control"] : ["view"],
    },
    { ttlSeconds: 120 },
  );
}
```

The browser makes a new key pair for each session and gives you the public half as `viewerKey`, so a copied grant is useless without the private key that never left that tab. `sub` is your user id. The computer shows it while that user is connected, and it decides what happens when a second viewer arrives: the same `sub` takes over the session, and a different one is told the computer is busy. Two minutes is plenty, since the SDK asks again when it needs to, and anything over five is refused.

On the page, `getGrant` calls your endpoint:

```tsx
<RemoteDesktop
  ref={desktop}
  serverUrl={didiDeskUrl}
  machineId={machine.machineId}
  hostKey={machine.hostKey}
  getGrant={({ viewerKey }) => fetchGrant(machine.machineId, viewerKey, access)}
  viewOnly={access === "view"}
  onStateChange={setState}
  onError={explain}
/>
```

The component fills its parent, so give the parent a height. Once it has the keyboard, keys go to the remote computer until the user presses Ctrl+Alt+Shift+M.

## View-only access

Sign `perm: ["view"]` and the host ignores all input from that session, whatever the page does. The `viewOnly` prop on its own only stops the viewer from capturing the mouse and keyboard, which is fine for a "just watching" toggle but isn't a restriction. If a user mustn't control a computer, decide that in your backend and don't take the browser's word for it, as the example does when it lets the user pick.

## Cut off access

Stopping one user takes two steps, and you need both:

1. **Stop signing grants for them.** Your endpoint refuses, so the browser can't open a new session or reconnect for long. A grant you signed earlier still works until it expires, though: two minutes in the example, five at most, plus a minute of clock tolerance.
2. **Delete their computers.** A running session never goes back to your endpoint, so it carries on until the computer is removed. `DELETE /api/machines/:id` ends it at once, makes earlier grants useless and tells the host to forget your key.

```ts
export async function cutOffUser(
  config: Config,
  machines: MachineStore,
  userId: string,
): Promise<void> {
  const owned = machines.list(userId);
  await Promise.all(
    owned.map(({ machineId }) => removeMachine(config, machines, userId, machineId)),
  );
}
```

So when a subscription lapses and access has to end right away, flip the plan flag first and then call this from your billing webhook, retrying if the Dididesk server can't be reached. The cost is that the user has to pair again if they come back. If you'd rather keep the pairing, do only the first step and accept that a session already open lasts until someone closes it, because a project has no way to end a session and keep the computer.

The delete call needs a project token for the same user who paired it:

```ts
const response = await fetch(new URL(`/api/machines/${machineId}`, config.didiDeskOrigin), {
  method: "DELETE",
  headers: { authorization: await authorize(config, userId) },
  signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
});
```

A computer that's offline when you delete it doesn't hear about it, and keeps your key until someone removes it from the host's menu. The server refuses that computer and every grant for it, so nothing can connect through your server in the meantime.

If the private key leaks, remove the project in the dashboard, which drops all its computers, then generate a new key, register it and have people pair again. Anyone whose computer was offline should remove the old access from the host's menu.

## Reconnects

A session that has connected once comes back by itself after a drop, with up to ten tries spread over a little more than a minute. It calls `getGrant` again whenever its grant is close to expiring, so your endpoint should be cheap and safe to call repeatedly, and it's also where a lapsed plan gets noticed.

A session that never connected doesn't retry. It tries each network route in turn and then closes. It also stays closed after `access-removed`, `unauthorized`, `tampered`, `busy`, `replaced`, `host-stopped` and `unsupported-codec`, where trying again wouldn't help. Call `reconnect()` on the component's ref to start over. A reload or a new `connect()` makes a new viewer key, so never cache grants on your side.

## Content-Security-Policy

This is the whole policy the example needs:

```ts
export function contentSecurityPolicy(didiDeskOrigin: string): string {
  const signalingOrigin = didiDeskOrigin.replace(/^http/, "ws");
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    `connect-src 'self' ${signalingOrigin}`,
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}
```

- `connect-src` needs your Dididesk server as `wss:`. Pairing happens on your backend, so the page never calls its HTTP API.
- `img-src data:` is for the remote computer's cursor shapes. Without it people see a normal arrow.
- Video and input travel over WebRTC, which this policy doesn't govern, and the component's inline styles are set from script, so `style-src 'self'` is enough.

The page also has to be a secure context, which means HTTPS or `localhost`. Over plain HTTP on a LAN address the browser won't create keys and the session closes as `unsupported-browser`.

Keep third-party scripts off the page that shows the viewer. Any script running there can ask your endpoint for a grant as the signed-in user.

## Errors your users will see

When a session ends, `state.status` is `closed` and `state.reason` says why. The example turns each reason into a sentence in [`src/web/status.ts`](../examples/embed/src/web/status.ts).

| Reason                          | What happened                                                                                                | What helps                                       |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| `grant-failed`                  | Your endpoint refused or failed. The error's `cause` is whatever `getGrant` threw                            | Show your own message, such as "plan has lapsed" |
| `server-unreachable`            | The server is down, or refused the grant before the socket opened (unknown computer, project removed, clock) | Check the server's address and your clock        |
| `host-offline`                  | The computer is off, asleep or not running Dididesk                                                          | Wake it, then connect again                      |
| `access-removed`                | The computer was removed, or your project's access was removed on it                                         | Pair again                                       |
| `unauthorized`                  | The computer refused the grant: it doesn't trust your key, or the grant was stale                            | Pair again, and check your server's clock        |
| `busy`                          | A different `sub` is connected                                                                               | Wait                                             |
| `replaced`                      | The same user connected somewhere else                                                                       | Connect again to take it back                    |
| `host-stopped`                  | Someone disconnected it at the computer                                                                      | Connect again                                    |
| `routes-failed`                 | No route got through, and `state.triedRoutes` lists why                                                      | Add a relay route on the server                  |
| `connection-lost`               | It dropped and didn't come back                                                                              | Connect again                                    |
| `capture-unavailable`           | The computer can't share its screen                                                                          | Allow screen recording there                     |
| `tampered`                      | The connection failed its signature check                                                                    | Try another network, and take it seriously       |
| `rate-limited`, `server-error`  | The server refused or failed                                                                                 | Wait a minute                                    |
| `unsupported-browser`, `-codec` | The browser lacks Ed25519 or H.264, or the page isn't secure                                                 | Update the browser, serve over HTTPS             |
| `viewer-left`, `internal`       | The page closed the session, or something unexpected broke                                                   | Connect again                                    |

Two warnings arrive through `onError` without ending anything: `playback-blocked` (the next click or key press starts the video) and `keyboard-lock-failed`. `onNotice` reports problems on the computer, such as `input-permission-missing`.

Pairing fails with its own codes, which the example maps to HTTP statuses: `invalid-code` (too short or mistyped), `pairing-not-found` (no computer is showing it), `pairing-expired`, `pairing-claimed` (someone else claimed it first, so tell the user to remove that access on the computer and pair again), `proof-failed` (wrong code, or the server changed the computer's identity) and `rate-limited`.

## An existing Bun backend with its own subscription check

If your app already knows who's signed in and whether they've paid, you only need one new endpoint plus somewhere to store the paired computers. `YourBackend` stands for the functions you already have:

```ts
export function desktopGrant<Subscription>(backend: YourBackend<Subscription>) {
  return async (request: BunRequest<"/api/desktop/:machineId/grant">): Promise<Response> => {
    if (request.headers.get("origin") !== backend.origin)
      return new Response(null, { status: 403 });
    const session = await backend.authenticate(request);
    if (!session) return new Response(null, { status: 401 });
    if (!backend.isSubscriptionActive(session.subscription)) {
      return new Response(null, { status: 403 });
    }
    const { machineId } = request.params;
    if (!(await backend.ownsMachine(session.userId, machineId))) {
      return new Response(null, { status: 404 });
    }
    const body = v.safeParse(Body, await request.json().catch(() => null));
    if (!body.success) return new Response(null, { status: 400 });
    const grant = await signGrant(backend.projectKey, {
      sub: session.userId,
      aud: machineId,
      vk: body.output.viewerKey,
      perm: ["view", "control"],
    });
    return Response.json({ grant });
  };
}
```

```ts
export function serve<Subscription>(backend: YourBackend<Subscription>, port: number) {
  return Bun.serve({
    port,
    routes: {
      "/api/desktop/:machineId/grant": { POST: desktopGrant(backend) },
    },
    fetch: () => new Response(null, { status: 404 }),
  });
}
```

The `Origin` check is what stops another site from using your user's cookie, so keep it unless your app already protects its state-changing routes. The project key loads from an environment variable:

```ts
export function readProjectKey(secret: string): Promise<SigningKey> {
  return signingKeyFromSeed(fromBase64Url(secret));
}
```

The whole file is [`samples/existing-backend.ts`](../examples/embed/samples/existing-backend.ts). If your backend isn't TypeScript, grants and project tokens are ordinary EdDSA JWTs, and [the protocol](protocol.md#tokens) lists their claims.

## Without React

`connect` from `@dididesk/client` takes a `<video>` for the picture and an element for input. You have to lay them out yourself and give the user a way to get the keyboard back:

```ts
export function didiDesktop(container: HTMLElement, options: DesktopOptions): Session {
  const video = document.createElement("video");
  const input = document.createElement("div");
  Object.assign(video.style, { width: "100%", height: "100%", objectFit: "contain" });
  Object.assign(input.style, { position: "absolute", inset: "0" });
  input.setAttribute("role", "application");
  input.setAttribute("aria-label", "Remote screen. Ctrl+Alt+Shift+M releases the keyboard.");
  container.style.position = "relative";
  container.replaceChildren(video, input);
  releaseKeyboardOnShortcut(input);

  const session = connect({ ...options, video, input });
  session.on("state", (state) => {
    container.dataset["status"] = state.status;
  });
  session.on("error", (error) => console.warn(error.code, error.message));
  return session;
}
```

`releaseKeyboardOnShortcut` is in [`samples/without-react.ts`](../examples/embed/samples/without-react.ts). Call `session.close()` when you remove the view. The SDK's [README](../client/sdk/README.md) lists every option and event.

## Getting the packages

Nothing is published to npm yet, so there's no `npm install` for any of this. The simplest route today is to bring `client/sdk`, `client/react`, `shared/protocol` and `shared/grants` into your own Bun workspaces, for instance through a git submodule. They ship TypeScript source, which Bun runs directly and your web bundler has to compile, and if you type-check with `tsc` you'll need `allowImportingTsExtensions`.

`bun run --filter @dididesk/client build` also writes a standalone package to `client/sdk/dist`, which you can install by path. It has the viewer and pairing but not the signing functions or the React component, so a backend still needs `shared/grants`.
