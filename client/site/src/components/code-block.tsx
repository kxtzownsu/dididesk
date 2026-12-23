import { highlight } from "../embed/highlight.ts";

export function CodeBlock({ code }: { code: string }) {
  return (
    <pre className="code-block">
      <code>
        {highlight(code).map(({ kind, text, at }) =>
          kind === "plain" ? (
            text
          ) : (
            <span key={at} className={`code-${kind}`}>
              {text}
            </span>
          ),
        )}
      </code>
    </pre>
  );
}
