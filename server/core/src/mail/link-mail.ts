import type { Mail } from "./mailer.ts";

export type LinkMail = {
  to: string;
  subject: string;
  request: string;
  action: string;
  link: string;
  note: string;
};

const ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (character) => ESCAPES[character] ?? character);
}

const BUTTON =
  "display:inline-block;padding:12px 20px;border-radius:10px;background:#5f3bf5;color:#ffffff;font-weight:600;text-decoration:none";

export function composeLinkMail({ to, subject, request, action, link, note }: LinkMail): Mail {
  const paragraphs = [
    `<p>${escapeHtml(request)}</p>`,
    `<p style="margin:24px 0"><a href="${escapeHtml(link)}" style="${BUTTON}">${escapeHtml(action)}</a></p>`,
    `<p style="color:#6b6680;font-size:14px">${escapeHtml(note)}</p>`,
  ];
  return {
    to,
    subject,
    text: [request, link, note].join("\n\n"),
    html: `<!doctype html><html lang="en"><body style="margin:0;padding:32px 24px;font:16px/1.5 system-ui,sans-serif;color:#16131f">${paragraphs.join("")}</body></html>`,
  };
}
