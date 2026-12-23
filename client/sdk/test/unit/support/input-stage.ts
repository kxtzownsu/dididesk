import {
  type ControlFromViewer,
  ControlFromViewer as ControlSchema,
  decodePointer,
  type PointerPacket,
} from "@dididesk/protocol";
import { is } from "valibot";
import type { DidideskError } from "../../../src/errors.ts";
import { InputCapture } from "../../../src/input/input-capture.ts";
import { openPage, type Page } from "./page.ts";

type PointerInit = Partial<
  Record<"clientX" | "clientY" | "buttons" | "movementX" | "movementY", number>
> & { isPrimary?: boolean };

export class InputStage {
  readonly page: Page = openPage();
  readonly control: ControlFromViewer[] = [];
  readonly packets: PointerPacket[] = [];
  readonly errors: DidideskError[] = [];
  private capture: InputCapture | null = null;

  start(): void {
    this.capture = new InputCapture({
      surface: this.page.surface,
      video: this.page.video,
      display: () => null,
      report: (error) => this.errors.push(error),
      sink: {
        sendControl: (message) => {
          if (!is(ControlSchema, message)) throw new Error("invalid control message");
          this.control.push(message);
        },
        sendPointer: (bytes) => {
          const packet = decodePointer(bytes);
          if (!packet) throw new Error("invalid pointer packet");
          this.packets.push(packet);
        },
      },
    });
  }

  stop(): void {
    this.capture?.dispose();
    this.page.restore();
  }

  dispose(): void {
    this.capture?.dispose();
  }

  pointer(type: string, init: PointerInit = {}): Event {
    const { clientX = 0, clientY = 0, movementX = 0, movementY = 0 } = init;
    const event = new PointerEvent(type, {
      pointerId: 1,
      isPrimary: init.isPrimary ?? true,
      buttons: init.buttons ?? 0,
      clientX,
      clientY,
      movementX,
      movementY,
      cancelable: true,
    });
    this.page.surface.dispatchEvent(event);
    return event;
  }

  key(type: "keydown" | "keyup", code: string, repeat = false): Event {
    const event = new KeyboardEvent(type, { code, repeat, cancelable: true });
    this.page.surface.dispatchEvent(event);
    return event;
  }

  wheel(deltaMode: number, deltaX: number, deltaY: number): Event {
    const event = new WheelEvent("wheel", { deltaMode, deltaX, deltaY, cancelable: true });
    this.page.surface.dispatchEvent(event);
    return event;
  }

  takeControl(): ControlFromViewer[] {
    return this.control.splice(0);
  }

  takeKeys(): string[] {
    return this.takeControl().map((message) => {
      if (message.type === "key") return `${message.code} ${message.down ? "down" : "up"}`;
      return message.type;
    });
  }
}
