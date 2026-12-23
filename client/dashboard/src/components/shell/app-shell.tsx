import { Button, Dialog } from "@opendesk/ui";
import { Menu, Search } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Link } from "../link.tsx";
import { QuickSwitcher } from "./quick-switcher.tsx";
import { Brand, type ShellProps, Sidebar } from "./sidebar.tsx";

type AppShellProps = Omit<ShellProps, "onSearch"> & { children: ReactNode };

type Overlay = "none" | "menu" | "switcher";

export function AppShell({ children, ...shell }: AppShellProps) {
  const [overlay, setOverlay] = useState<Overlay>("none");
  const [shownAt, setShownAt] = useState(shell.pathname);
  const close = () => setOverlay("none");
  const search = () => setOverlay("switcher");

  if (shownAt !== shell.pathname) {
    setShownAt(shell.pathname);
    close();
  }

  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setOverlay((current) => (current === "switcher" ? "none" : "switcher"));
    };
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  return (
    <div className="shell">
      <a href="#content" className="skip-link">
        Skip to content
      </a>
      <aside className="shell-side">
        <Sidebar {...shell} onSearch={search} />
      </aside>
      <header className="shell-bar">
        <Link href="/" className="brand-link">
          <Brand name={shell.name} />
        </Link>
        <Button
          variant="ghost"
          iconOnly
          icon={<Search size={18} aria-hidden="true" />}
          onClick={search}
        >
          Jump to
        </Button>
        <Button
          variant="ghost"
          iconOnly
          icon={<Menu size={18} aria-hidden="true" />}
          onClick={() => setOverlay("menu")}
        >
          Open menu
        </Button>
      </header>
      <div id="content" className="shell-content" tabIndex={-1}>
        {children}
      </div>
      <Dialog open={overlay === "menu"} onClose={close} title="Menu">
        <Sidebar {...shell} onSearch={search} />
      </Dialog>
      <QuickSwitcher open={overlay === "switcher"} onClose={close} />
    </div>
  );
}
