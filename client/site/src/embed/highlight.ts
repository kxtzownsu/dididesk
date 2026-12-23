export type TokenKind = "plain" | "keyword" | "string" | "name";
export type CodeToken = { kind: TokenKind; text: string; at: number };

const TOKENS =
  /(?<string>"[^"\n]*")|(?<keyword>\b(?:import|from|const|async|await|return|export|function|if|new)\b)|(?<name>\b(?:RemoteDesktop|signGrant)\b)/g;

function kindOf(groups: Record<string, string | undefined> | undefined): TokenKind {
  if (groups?.string !== undefined) return "string";
  return groups?.keyword === undefined ? "name" : "keyword";
}

export function highlight(code: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  let end = 0;
  for (const match of code.matchAll(TOKENS)) {
    if (match.index > end)
      tokens.push({ kind: "plain", text: code.slice(end, match.index), at: end });
    tokens.push({ kind: kindOf(match.groups), text: match[0], at: match.index });
    end = match.index + match[0].length;
  }
  if (end < code.length) tokens.push({ kind: "plain", text: code.slice(end), at: end });
  return tokens;
}
