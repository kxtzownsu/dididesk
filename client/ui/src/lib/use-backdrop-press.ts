import { useEffect } from "react";
import type { RefObject } from "react";

export function useBackdropPress(
  ref: RefObject<HTMLDialogElement | null>,
  enabled: boolean,
  onPress: () => void,
): void {
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !enabled) return;
    let startedOnBackdrop = false;
    const handleDown = (event: MouseEvent) => {
      startedOnBackdrop = event.target === dialog;
    };
    const handleClick = (event: MouseEvent) => {
      if (startedOnBackdrop && event.target === dialog) onPress();
      startedOnBackdrop = false;
    };
    dialog.addEventListener("mousedown", handleDown);
    dialog.addEventListener("click", handleClick);
    return () => {
      dialog.removeEventListener("mousedown", handleDown);
      dialog.removeEventListener("click", handleClick);
    };
  }, [ref, enabled, onPress]);
}
