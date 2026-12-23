import { useEffect, useState } from "react";
import type { Account } from "../shared/api.ts";
import { loadAccount } from "./api.ts";
import { LoginForm } from "./login-form.tsx";
import { Workspace } from "./workspace.tsx";

export function App() {
  const [account, setAccount] = useState<Account | null | "loading">("loading");
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((current) => current + 1);

  useEffect(() => {
    let abandoned = false;
    loadAccount()
      .then((loaded) => {
        if (!abandoned) setAccount(loaded);
      })
      .catch((error: unknown) => console.error(error));
    return () => {
      abandoned = true;
    };
  }, [version]);

  if (account === "loading") return <p>Loading</p>;
  if (!account) return <LoginForm onSignedIn={reload} />;
  return <Workspace account={account} onSignedOut={reload} />;
}
