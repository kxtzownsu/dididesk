import type { ComponentProps, ReactNode } from "react";
import { classNames } from "../lib/class-names";

export type PanelProps = ComponentProps<"section"> & {
  as?: "section" | "div" | "article" | "aside" | undefined;
};

export function Panel({ as = "section", className, ...rest }: PanelProps) {
  const Element = as as "section";
  return <Element {...rest} className={classNames("ui-panel", className)} />;
}

export type PanelHeaderProps = Omit<ComponentProps<"header">, "title"> & {
  title: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  description?: ReactNode;
  titleId?: string | undefined;
  headingLevel?: 1 | 2 | 3 | 4 | undefined;
};

export function PanelHeader({
  title,
  icon,
  actions,
  description,
  titleId,
  headingLevel = 2,
  className,
  ...rest
}: PanelHeaderProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <header {...rest} className={classNames("ui-panel-header", className)}>
      {icon ? (
        <span className="ui-panel-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <div className="ui-panel-heading">
        <Heading id={titleId} className="ui-panel-title">
          {title}
        </Heading>
        {description ? <p className="ui-panel-description">{description}</p> : null}
      </div>
      {actions ? <div className="ui-panel-actions">{actions}</div> : null}
    </header>
  );
}

export type InsetProps = ComponentProps<"div"> & {
  raised?: boolean | undefined;
};

export function Inset({ raised = false, className, ...rest }: InsetProps) {
  return (
    <div {...rest} className={classNames("ui-inset", raised && "ui-inset-raised", className)} />
  );
}
