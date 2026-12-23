export type TokenKind = "plain" | "string" | "name";
export type CodeToken = { kind: TokenKind; text: string; at: number };

const TOKENS = /"[^"\n]*"|\bRemoteDesktop\b/g;

export function highlight(code: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  let end = 0;
  for (const { 0: text, index: at } of code.matchAll(TOKENS)) {
    if (at > end) tokens.push({ kind: "plain", text: code.slice(end, at), at: end });
    tokens.push({ kind: text.startsWith('"') ? "string" : "name", text, at });
    end = at + text.length;
  }
  if (end < code.length) tokens.push({ kind: "plain", text: code.slice(end), at: end });
  return tokens;
}
