import { FileText, Film, Folder } from "lucide-react";
import { useState } from "react";

const FILES = [
  { name: "cut-01.mov", detail: "Yesterday", icon: Film },
  { name: "cut-02.mov", detail: "Today", icon: Film },
  { name: "notes.txt", detail: "Today", icon: FileText },
  { name: "archive", detail: "12 items", icon: Folder },
] as const;

export function FilesApp() {
  const [selected, setSelected] = useState<string>("cut-02.mov");
  return (
    <ul className="files">
      {FILES.map(({ name, detail, icon: Icon }) => (
        <li key={name}>
          <button
            type="button"
            className="file"
            aria-pressed={selected === name}
            onClick={() => setSelected(name)}
          >
            <Icon aria-hidden="true" />
            <span className="file-name">{name}</span>
            <span className="file-detail">{detail}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
