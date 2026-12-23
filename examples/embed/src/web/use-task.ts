import { useState } from "react";

export function useTask() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function run(work: () => Promise<void>): void {
    setPending(true);
    setError(null);
    work()
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Something went wrong");
      })
      .finally(() => setPending(false));
  }

  return { pending, error, run };
}
