import { Keyboard } from "lucide-react";
import wallpaper from "../art/doorway.png";
import type { Gesture } from "./gestures.ts";

const FILES = ["cut-01.mov", "cut-02.mov", "notes.txt", "poster.png", "sound.wav", "titles.mov"];
const PICKED = "cut-02.mov";
const RENAMED = "final-cut.mov";
const MENU = ["Open", "Rename", "Duplicate"];
const KEY_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];

export function PhonePicture({ gesture }: { gesture: Gesture }) {
  return (
    <div className="phone" data-gesture={gesture}>
      <div className="phone-desktop">
        <img src={wallpaper} width={400} height={200} loading="lazy" alt="" />
        <div className="phone-window">
          <span className="phone-window-bar" />
          <ul>
            {FILES.map((name) => (
              <li key={name} data-picked={name === PICKED}>
                {name === PICKED && gesture === "type" ? <span>{RENAMED}</span> : name}
              </li>
            ))}
          </ul>
        </div>
        <ul className="phone-menu">
          {MENU.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>
      <span className="phone-touch" />
      <span className="phone-touch" />
      <span className="phone-keyboard-button">
        <Keyboard />
      </span>
      <div className="phone-keyboard">
        {KEY_ROWS.map((row) => (
          <span key={row}>
            {Array.from(row, (key) => (
              <kbd key={key}>{key}</kbd>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}
