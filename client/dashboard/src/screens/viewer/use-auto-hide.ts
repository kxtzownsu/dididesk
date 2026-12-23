import { useCallback, useEffect, useState } from "react";

export const HIDE_AFTER_MS = 3000;

export function useAutoHide(holdOpen: boolean): { visible: boolean; reveal: () => void } {
  const [round, setRound] = useState(0);
  const [expiredRound, setExpiredRound] = useState(-1);

  useEffect(() => {
    if (holdOpen) return;
    const timer = setTimeout(() => setExpiredRound(round), HIDE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [holdOpen, round]);

  const reveal = useCallback(() => setRound((value) => value + 1), []);

  return { visible: holdOpen || expiredRound !== round, reveal };
}
