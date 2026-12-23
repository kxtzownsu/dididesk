import type { Point } from "./delay-line.ts";

export const APPS = ["files", "terminal", "render"] as const;
export type App = (typeof APPS)[number];

export type DesktopState = {
  stack: readonly App[];
  closed: readonly App[];
  offsets: Readonly<Record<App, Point>>;
};

export type DesktopAction =
  | { type: "raise"; app: App }
  | { type: "toggle"; app: App }
  | { type: "move"; app: App; offset: Point };

const ORIGIN: Point = { x: 0, y: 0 };

export const INITIAL_DESKTOP: DesktopState = {
  stack: ["files", "render", "terminal"],
  closed: [],
  offsets: { files: ORIGIN, terminal: ORIGIN, render: ORIGIN },
};

export function frontApp({ stack, closed }: DesktopState): App | undefined {
  return stack.findLast((app) => !closed.includes(app));
}

function raise(state: DesktopState, app: App): DesktopState {
  if (state.stack.at(-1) === app) return state;
  return { ...state, stack: [...state.stack.filter((name) => name !== app), app] };
}

export function reduceDesktop(state: DesktopState, action: DesktopAction): DesktopState {
  const { app } = action;
  switch (action.type) {
    case "raise":
      return raise(state, app);
    case "move":
      return { ...state, offsets: { ...state.offsets, [app]: action.offset } };
    case "toggle": {
      const reopened = { ...state, closed: state.closed.filter((name) => name !== app) };
      if (state.closed.includes(app)) return raise(reopened, app);
      if (frontApp(state) !== app) return raise(state, app);
      return { ...state, closed: [...state.closed, app] };
    }
  }
}
