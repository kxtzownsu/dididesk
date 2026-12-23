import type { Box, Point } from "../input/content-box.ts";
import { scopeOf } from "../tree-scope.ts";
import { drawnBox } from "./cursor-size.ts";
import type { CursorShape } from "./shape.ts";

export type Placement = { shape: CursorShape; at: Point; scale: number; visible: Box };

export class CursorOverlay {
  private readonly canvas: HTMLCanvasElement;
  private drawn: CursorShape | null = null;
  private wanted: Placement | null = null;
  private readonly unreadable = new WeakSet<CursorShape>();
  private offset: Point = { x: 0, y: 0 };

  constructor(
    private readonly video: HTMLVideoElement,
    private readonly fail: (error: unknown) => void,
  ) {
    this.canvas = video.ownerDocument.createElement("canvas");
    this.canvas.setAttribute("aria-hidden", "true");
    Object.assign(this.canvas.style, {
      position: "fixed",
      inset: "0 auto auto 0",
      margin: "0",
      border: "0",
      padding: "0",
      background: "none",
      maxWidth: "none",
      maxHeight: "none",
      pointerEvents: "none",
      transformOrigin: "0 0",
      willChange: "transform",
      visibility: "hidden",
    });
    video.after(this.canvas);
    this.followFullscreen();
  }

  show(placement: Placement): void {
    this.wanted = placement;
    if (this.drawn === placement.shape) {
      this.place(placement);
      return;
    }
    if (this.unreadable.has(placement.shape)) {
      this.canvas.style.visibility = "hidden";
      return;
    }
    this.draw(placement.shape).catch((error: unknown) => this.giveUp(placement.shape, error));
  }

  hide(): void {
    this.wanted = null;
    this.canvas.style.visibility = "hidden";
  }

  followFullscreen(): void {
    if (scopeOf(this.video).fullscreenElement !== this.video) {
      this.canvas.removeAttribute("popover");
      return;
    }
    this.canvas.popover = "manual";
    this.canvas.showPopover();
  }

  dispose(): void {
    this.wanted = null;
    this.canvas.remove();
  }

  private async draw(shape: CursorShape): Promise<void> {
    const bitmap = await shape.decode();
    if (this.wanted?.shape !== shape) return;
    if (this.drawn !== shape) {
      this.canvas.width = bitmap.width;
      this.canvas.height = bitmap.height;
      this.canvas.style.width = `${shape.width}px`;
      this.canvas.style.height = `${shape.height}px`;
      this.canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
      this.drawn = shape;
    }
    this.place(this.wanted);
  }

  private giveUp(shape: CursorShape, error: unknown): void {
    if (this.unreadable.has(shape)) return;
    this.unreadable.add(shape);
    this.canvas.style.visibility = "hidden";
    this.fail(error);
  }

  private place(placement: Placement): void {
    const { scale, visible } = placement;
    const { style } = this.canvas;
    const { x, y, width, height } = drawnBox(placement);
    const current = this.canvas.getBoundingClientRect();
    this.offset = {
      x: this.offset.x + x - current.left,
      y: this.offset.y + y - current.top,
    };
    const hidden = [
      visible.y - y,
      x + width - visible.x - visible.width,
      y + height - visible.y - visible.height,
      visible.x - x,
    ].map((length) => `${Math.max(length, 0) / scale}px`);
    style.clipPath = `inset(${hidden.join(" ")})`;
    style.transform = `translate(${this.offset.x}px, ${this.offset.y}px) scale(${scale})`;
    style.visibility = "visible";
  }
}
