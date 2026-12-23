import { type ReactNode, useEffect, useState } from "react";
import { Header, type HeaderProps } from "./header.tsx";
import { QuickSwitcher } from "./quick-switcher.tsx";

type AppShellProps = Omit<HeaderProps, "onSearch"> & { children: ReactNode };

export function AppShell({ children, ...header }: AppShellProps) {
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setSearching((open) => !open);
    };
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#content"
        className="sr-only z-50 rounded-lg bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <Header {...header} onSearch={() => setSearching(true)} />
      <div id="content" tabIndex={-1} className="flex flex-1 flex-col outline-none">
        {children}
      </div>
      <QuickSwitcher open={searching} onOpenChange={setSearching} />
    </div>
  );
}
