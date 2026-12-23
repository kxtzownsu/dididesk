import { useState } from "react";
import { messageFor } from "./errors.ts";

export type Task = {
  pending: boolean;
  error: string | null;
  run: (work: () => Promise<void>) => Promise<void>;
  fail: (message: string | null) => void;
};

export function useTask(): Task {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(work: () => Promise<void>): Promise<void> {
    setPending(true);
    setError(null);
    try {
      await work();
    } catch (cause) {
      setError(messageFor(cause));
    } finally {
      setPending(false);
    }
  }

  return { pending, error, run, fail: setError };
}
