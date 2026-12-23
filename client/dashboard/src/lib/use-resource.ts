import { useCallback, useEffect, useRef, useState } from "react";
import { messageFor } from "./errors.ts";

export type Resource<T> = {
  data: T | undefined;
  error: string | null;
  reload: () => Promise<void>;
};

export function useResource<T>(load: () => Promise<T>, refreshMs?: number): Resource<T> {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const reload = useCallback(() => {
    latest.current += 1;
    const request = latest.current;
    return load().then(
      (result) => {
        if (request !== latest.current) return;
        setData(result);
        setError(null);
      },
      (cause: unknown) => {
        if (request === latest.current) setError(messageFor(cause));
      },
    );
  }, [load]);

  useEffect(() => {
    void reload();
    if (!refreshMs) return;
    const timer = setInterval(() => {
      if (!document.hidden) void reload();
    }, refreshMs);
    return () => {
      clearInterval(timer);
      latest.current += 1;
    };
  }, [reload, refreshMs]);

  return { data, error, reload };
}
