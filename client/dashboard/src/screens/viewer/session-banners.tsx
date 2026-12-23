import type { NoticeCode, DidideskError } from "@dididesk/react";
import { Toast } from "@dididesk/ui";

type BannerProps = {
  machineName: string;
  notice: NoticeCode | null;
  problem: DidideskError | null;
  onDismiss: () => void;
};

function bannerText({ machineName, notice, problem }: Omit<BannerProps, "onDismiss">) {
  if (problem?.code === "playback-blocked") {
    return "The browser held the video back. Click the screen to start it.";
  }
  if (problem?.code === "keyboard-lock-failed") {
    return "System shortcuts stay with this computer while you're in full screen.";
  }
  if (notice === "screen-permission-missing") {
    return `${machineName} hasn't allowed screen recording, so there may be no picture. Allow it on that Mac.`;
  }
  if (notice === "input-permission-missing") {
    return `${machineName} hasn't allowed control, so clicks and keys do nothing. Allow it on that Mac.`;
  }
  return null;
}

export function SessionBanners({ onDismiss, ...rest }: BannerProps) {
  const text = bannerText(rest);
  if (!text) return null;
  return (
    <Toast tone="warn" className="banner" onDismiss={onDismiss}>
      {text}
    </Toast>
  );
}
