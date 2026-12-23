# Host platform contract

Each operating system implements the interfaces in `host/internal/media`, `host/internal/input`, `host/internal/keystore` and `host/internal/tray`.

## Video source

- The context passed to `Start` covers the whole stream. Cancelling it stops capture, and `Close` still has to be called.
- `Start` returns an error when capture can't begin, for example `media.ErrPermission`.
- A source recovers from temporary problems by itself, such as a display changing resolution.
- `Failed` receives one error when a running source stops for good. It stays silent after a normal `Close` or cancellation. The session then ends capture and tells the viewer.
- `deliver` is never called after `Close` returns.

## Input

- `MoveTo` takes 0 to 1 across the main display, with the origin at the top left.
- `MoveBy` takes whole display points.
- `Wheel` takes DOM pixels. Positive `dy` scrolls down and positive `dx` scrolls right.
- `Close` releases every held key and button.

## Key storage

- `keystore.ErrNotFound` means the secret was never saved. A locked or unreachable store must return a different error, because the host creates a new identity when it sees `ErrNotFound` and would lose its pairing.
