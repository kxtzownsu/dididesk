import type { ReactNode, Ref } from "react";

type PageHeaderProps = {
  title: string;
  summary?: ReactNode;
  actions?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
};

export function PageHeader({ title, summary, actions, headingRef }: PageHeaderProps) {
  return (
    <header className="page-header">
      <div>
        <h1 ref={headingRef} tabIndex={-1}>
          {title}
        </h1>
        {summary ? <p>{summary}</p> : null}
      </div>
      {actions ? <div className="actions">{actions}</div> : null}
    </header>
  );
}
