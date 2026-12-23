# Host platform contract

Each operating system implements the interfaces in `host/internal/media`, `host/internal/input`, `host/internal/keystore` and `host/internal/tray`.

## Video source

- The context passed to `Start` covers the whole stream. Cancelling it stops capture, and `Close` still has to be called.
- `Start` returns an error when capture can't begin, for example `media.ErrPermission`.
- A screen source wakes a sleeping display when it starts and keeps it awake until it stops, because a sleeping display can't be captured. The test pattern never touches the display.
- A source recovers from temporary problems by itself, such as a display changing resolution.
- `Failed` receives one error when a running source stops for good. It stays silent after a normal `Close` or cancellation. The session then ends capture and tells the viewer.
- `deliver` is never called after `Close` returns.

- `Config.HideCursor` leaves the cursor out of the picture.

## Cursor

- `Watch` runs until its context is cancelled and then returns nil. It returns `cursor.ErrUnavailable` when the system can't report the cursor, either at the start or later. The session then captures the cursor in the video again.
- `changed` is called from one goroutine, first with the current state and then on every change.
- `Shape` keeps the same pointer while the cursor looks the same. It's nil when the cursor is hidden or on another display.
- `X` and `Y` use the same 0 to 1 range as `MoveTo`.

## Input

- `MoveTo` takes 0 to 1 across the main display, with the origin at the top left.
- `MoveBy` takes whole display points.
- `Wheel` takes DOM pixels. Positive `dy` scrolls down and positive `dx` scrolls right.
- `Close` releases every held key and button.

## Start at login

- `Autostart` returns `errors.ErrUnsupported` when the host can't register itself, for example when it runs outside an app bundle. The menu then leaves the option out.
- The host turns it on once, right after its first successful pairing, because people pair a machine to reach it later. After that only the menu changes it.

## Key storage

- `keystore.ErrNotFound` means the secret was never saved. A locked or unreachable store must return a different error, because the host creates a new identity when it sees `ErrNotFound` and would lose its pairing.
