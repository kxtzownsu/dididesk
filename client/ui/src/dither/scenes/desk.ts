import { Field, outside } from "../field";
import { between, pick } from "../random";
import { moon, pointerAt, stars } from "../shapes";
import type { SceneBuilder } from "./types";

export const desk: SceneBuilder = ({ cols, rows, focus, random }) => {
  const unit = Math.min(rows / 100, cols / 110);
  const center = Math.round(cols * focus);
  const deskTop = Math.round(rows * 0.76);
  const half = Math.round(32 * unit);
  const screen = {
    left: center - half,
    right: center + half,
    top: Math.round(deskTop - 48 * unit),
    bottom: Math.round(deskTop - 9 * unit),
  };
  const room = new Field(cols, rows);
  const line = Math.max(1, Math.round(1.2 * unit));

  const windowSide = focus > 0.5 ? -1 : 1;
  const wallWidth = windowSide > 0 ? cols - center : center;
  const windowOffset = Math.min(between(random, 78, 92) * unit, wallWidth - 26 * unit);
  const windowCenter = center + windowSide * windowOffset;
  const windowFits = windowOffset > 58 * unit;
  const pane = {
    left: windowCenter - 20 * unit,
    right: windowCenter + 20 * unit,
    top: rows * 0.1,
    bottom: rows * 0.1 + 46 * unit,
  };
  const night = new Field(cols, rows);
  night.shade((_x, y) => 0.05 + (0.1 * y) / rows);
  stars(night, random, pane.bottom, Math.round((cols * rows) / 160));
  moon(night, windowCenter + pick(random, [-10, 10]) * unit, pane.top + 13 * unit, 6 * unit);

  room.shade((x, y) => {
    const distance = Math.hypot(
      outside(x, screen.left, screen.right),
      outside(y, screen.top, screen.bottom),
    );
    const wall = 0.004 + 0.42 * Math.exp(-distance / (20 * unit));
    if (y < deskTop) return wall;
    const reach = Math.exp(-outside(x, screen.left, screen.right) / (26 * unit));
    return 0.62 * reach * Math.exp(-(y - deskTop) / (9 * unit));
  });
  if (windowFits)
    room.shadeBox(pane.left, pane.top, pane.right, pane.bottom, (x, y) => {
      const bar =
        Math.abs(x - windowCenter) < line || Math.abs(y - (pane.top + pane.bottom) / 2) < line;
      const frame = x < pane.left + line || x > pane.right - line - 1 || y > pane.bottom - line - 1;
      return bar || frame ? 0.2 : (night.light[y * cols + x] ?? 0);
    });

  room.box(center - 3 * unit, screen.bottom, center + 3 * unit, deskTop, 0.12);
  room.box(center - 11 * unit, deskTop - 2 * unit, center + 11 * unit, deskTop, 0.3);
  room.box(
    screen.left - 2 * line,
    screen.top - 2 * line,
    screen.right + 2 * line,
    screen.bottom + 2 * line,
    0.02,
  );

  const mug = center - windowSide * between(random, 42, 48) * unit;
  const mugTop = deskTop - 6 * unit;
  const handle = mug - windowSide * 3.5 * unit;
  room.box(handle - 1.5 * unit, mugTop + unit, handle + 1.5 * unit, deskTop - 1.5 * unit, 0.02);
  room.box(handle - 0.5 * unit, mugTop + 2 * unit, handle + 0.5 * unit, deskTop - 2.5 * unit, 0.2);
  room.box(mug - 2.5 * unit, mugTop, mug + 2.5 * unit, deskTop, 0.02);
  room.box(mug - 2.5 * unit, mugTop, mug + 2.5 * unit, mugTop + line, 0.6);

  const chair = {
    x: center + pick(random, [-1, 1]) * between(random, 12, 20) * unit,
    top: deskTop - 7 * unit,
    half: 12 * unit,
    height: 17 * unit,
    seat: rows - 3 * unit,
  };

  const app = {
    left: screen.left + between(random, 5, 16) * unit,
    top: screen.top + between(random, 7, 10) * unit,
    width: between(random, 28, 34) * unit,
    height: between(random, 18, 22) * unit,
  };
  const rowsOfText = Array.from({ length: 3 }, () => between(random, 0.35, 0.8));

  return (field, seconds) => {
    field.copyFrom(room);
    field.shadeBox(screen.left, screen.top, screen.right, screen.bottom, (x, y) => {
      const down = (y - screen.top) / (screen.bottom - screen.top);
      const across = (x - screen.left) / (screen.right - screen.left);
      return 0.5 + 0.16 * Math.sin(across * 3 + down * 2 + seconds * 0.25);
    });
    field.box(screen.left, screen.top, screen.right, screen.top + 2.4 * unit, 0.9);
    field.box(app.left, app.top, app.left + app.width, app.top + app.height, 0.98);
    field.box(app.left, app.top, app.left + app.width, app.top + 3 * unit, 0.3);
    rowsOfText.forEach((length, index) => {
      const top = app.top + (6 + index * 3.8) * unit;
      field.box(
        app.left + 3 * unit,
        top,
        app.left + 3 * unit + length * (app.width - 6 * unit),
        top + Math.max(1, 1.2 * unit),
        0.55,
      );
    });
    const drift = seconds * 0.45;
    const x = center + (6 + 13 * Math.sin(drift)) * unit;
    const y = (screen.top + screen.bottom) / 2 + (1 + 9 * Math.sin(drift * 1.7 + 1)) * unit;
    field.polygon(pointerAt(x - 1.2 * unit, y - 1.8 * unit, 16 * unit), () => 0.05);
    field.polygon(pointerAt(x, y, 12 * unit), () => 1);

    field.shadeBox(chair.x - 17 * unit, chair.top, chair.x + 17 * unit, rows, (cx, cy, light) => {
      const across = Math.abs(cx + 0.5 - chair.x);
      const down = cy + 0.5 - chair.top;
      const corner = Math.hypot(
        Math.max(0, across - chair.half + 5 * unit),
        outside(down, 5 * unit, chair.height - 5 * unit),
      );
      if (corner <= 5 * unit) return corner > 5 * unit - line && down < 5 * unit ? 0.5 : 0;
      const post = across < 2 * unit && down > chair.height - line;
      const seat = across < 15 * unit && cy >= chair.seat;
      const arm = Math.abs(across - 14.5 * unit) < 1.5 * unit && down > chair.height * 0.72;
      return post || seat || arm ? 0 : light;
    });
  };
};
