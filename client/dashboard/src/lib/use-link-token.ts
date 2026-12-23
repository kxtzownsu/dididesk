import { useEffect, useState } from "react";

export function useLinkToken(): string {
  const [token] = useState(() => window.location.hash.slice(1));

  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  return token;
}
