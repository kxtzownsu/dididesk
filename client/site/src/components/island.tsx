import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { type IslandName, type IslandProps, islandComponent } from "../islands.tsx";

type Props<Name extends IslandName> = {
  name: Name;
  id: string;
  props?: IslandProps<Name> & object;
  className?: string;
};

export function Island<Name extends IslandName>({ name, id, props, className }: Props<Name>) {
  const html = renderToString(createElement(islandComponent(name), props), {
    identifierPrefix: id,
  });
  return (
    <div
      id={id}
      className={className}
      data-island={name}
      data-props={props && JSON.stringify(props)}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
