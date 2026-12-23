import {
  type ControlFromViewer,
  ControlFromViewer as ControlSchema,
  decodePointer,
  type PointerPacket,
} from "@dididesk/protocol";
import { is } from "valibot";
import type { DidideskError } from "../../../src/errors.ts";
import { InputCapture } from "../../../src/input/input-capture.ts";
import { claimSurface } from "../../../src/input/surface-claim.ts";
import { defineValue, openPage, type Page } from "./page.ts";

type PointerInit = Partial<
  Record<"clientX" | "clientY" | "buttons" | "movementX" | "movementY", number>
> & { isPrimary?: boolean };

type KeyInit = KeyboardEventInit & { isAltGraph?: boolean };

export class InputStage {
  readonly page: Page = openPage();
  readonly control: ControlFromViewer[] = [];
  readonly packets: PointerPacket[] = [];
  readonly errors: DidideskError[] = [];
  private capture: InputCapture | null = null;
  private releaseSurface: (() => void) | null = null;
  private readonly physicallyDown = new Set<string>();

  start(): void {
    this.releaseSurface = claimSurface(this.page.surface);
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
    this.dispose();
    this.releaseSurface?.();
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
      ...this.modifiers(),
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

  key(type: "keydown" | "keyup", code: string, init: KeyInit | boolean = {}): Event {
    if (type === "keydown") this.physicallyDown.add(code);
    else this.physicallyDown.delete(code);
    const { isAltGraph = false, ...change } = typeof init === "boolean" ? { repeat: init } : init;
    const event = new KeyboardEvent(type, {
      code,
      bubbles: true,
      cancelable: true,
      ...this.modifiers(),
      ...change,
    });
    defineValue(event, "getModifierState", (name: string) => name === "AltGraph" && isAltGraph);
    this.page.surface.dispatchEvent(event);
    return event;
  }

  moveToShadow(): { root: ShadowRoot; host: HTMLElement } {
    const host = document.createElement("section");
    const root = host.attachShadow({ mode: "open" });
    document.body.append(host);
    root.append(this.page.surface);
    return { root, host };
  }

  loseKeyUp(code: string): void {
    this.physicallyDown.delete(code);
  }

  private modifiers() {
    const isDown = (family: string) =>
      [...this.physicallyDown].some((code) => code.startsWith(family));
    return {
      shiftKey: isDown("Shift"),
      ctrlKey: isDown("Control"),
      altKey: isDown("Alt"),
      metaKey: isDown("Meta"),
    };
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
