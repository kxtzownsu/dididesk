export const GESTURES = [
  { value: "tap", label: "Tap", line: "Tap to click" },
  { value: "hold", label: "Hold", line: "Hold to right-click" },
  { value: "swipe", label: "Swipe", line: "Swipe to scroll" },
  { value: "pinch", label: "Pinch", line: "Pinch to zoom" },
  { value: "type", label: "Type", line: "Open the keyboard to type" },
] as const;

export type Gesture = (typeof GESTURES)[number]["value"];
