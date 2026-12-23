# Host platform contract

Each operating system implements the interfaces in `host/internal/media`, `host/internal/input`, `host/internal/keystore` and `host/internal/tray`.

## Video source

- The context passed to `Start` covers the whole stream. Cancelling it stops capture, and `Close` still has to be called.
- `Start` returns an error when capture can't begin, for example `media.ErrPermission`.
- A screen source wakes a sleeping display when it starts and keeps it awake until it stops, because a sleeping display can't be captured. The test pattern never touches the display.
- A source recovers from temporary problems by itself, such as a display changing resolution.
- `Failed` receives one error when a running source stops for good. It stays silent after a normal `Close` or cancellation. The session then ends capture and tells the viewer.
- `deliver` is never called after `Close` returns, and must not call `Close` itself, which would deadlock.

- `Config.HideCursor` leaves the cursor out of the picture.

## Cursor

- `Watch` runs until its context is cancelled and then returns nil. It returns `cursor.ErrUnavailable` when the system can't report the cursor, either at the start or later. The session then captures the cursor in the video again.
- `changed` is called from one goroutine, first with the current state and then on every change.
- `Shape` keeps the same pointer while the cursor looks the same. It's nil when the cursor is hidden or on another display.
- `X` and `Y` use the same 0 to 1 range as `MoveTo`.
- `DisplayWidth` is the main display's width in points, and is set even when `Shape` is nil.

## Input

- `MoveTo` takes 0 to 1 across the main display, with the origin at the top left.
- `MoveBy` takes whole display points.
- `Wheel` takes DOM pixels. Positive `dy` scrolls down and positive `dx` scrolls right.
- `Close` releases every held key and button.

## Start at login

- `Autostart` returns `errors.ErrUnsupported` when the host can't register itself, for example when it runs outside an app bundle. The menu then leaves the option out.
- The host turns it on once, right after its first successful pairing, because people pair a machine to reach it later. After that only the menu changes it.

## Command line

- The app takes no commands or options besides `--help` and `--version`. Otherwise any program running as the user could start it with its own server and no menu, and borrow its screen and input permissions.
- The host treats itself as the app when its real path is inside an `.app` bundle, or when its own code signature is the app's. A copy or a link of the app's binary is refused in the same way.
- A binary from `go build ./cmd/opendesk-host` has neither, so it keeps the commands for tests and development.
- On a Mac, settings and logs live in the home folder from the account record, and `HOME` has no effect on them.

## Key storage

- `keystore.ErrNotFound` means the secret was never saved. A locked or unreachable store must return a different error, because the host creates a new identity when it sees `ErrNotFound` and would lose its pairing. The host shows the problem and tries again every 10 seconds.
- A removal that can't be saved still ends that access at once. The host keeps the problem visible and tries to save it again until it works.
- Everything that decides who gets in lives in the key store and never in a plain file: the host key, trusted issuers, recent removals, the recovery public key and MAC key, and the server address. Otherwise any program running as the user could add its own key and borrow the host's screen and input permissions.

## Menu

- `Access` lists everyone who can connect. Removing an entry works while the server is unreachable.
- `Notice` reports a new pairing or enrollment until someone dismisses it. It can't be dismissed while a viewer is connected, because the notice may be about that viewer. The recovery code can't be replaced then either.
- The recovery code never shows while a viewer is connected.
- `NeedsServer` opens a window that asks for the server address, because an app started from Finder has no command line. `SetServer` checks the address and returns an error the window can show, without waiting for the network. An address without a scheme gets `https://`, and plain `http` works only for this computer itself.
- `CanChangeServer` is true only while nobody has access. A paired host never moves to another server.
- The menu reads the system permissions itself, so `Problem` leaves them out.
