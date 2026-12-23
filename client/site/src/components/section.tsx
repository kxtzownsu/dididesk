import type { ReactNode } from "react";

type Props = {
  id: string;
  title: string;
  lead: ReactNode;
  figure?: ReactNode;
  children: ReactNode;
};

export function Section({ id, title, lead, figure, children }: Props) {
  const heading = (
    <div className="section-heading">
      <h2 id={`${id}-title`}>{title}</h2>
      <p>{lead}</p>
    </div>
  );
  return (
    <section id={id} className="section shell" aria-labelledby={`${id}-title`}>
      {figure ? (
        <div className="section-with-figure">
          {heading}
          {figure}
        </div>
      ) : (
        heading
      )}
      {children}
    </section>
  );
}
