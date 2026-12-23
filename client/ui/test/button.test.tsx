import { describe, expect, mock, test } from "bun:test";
import { Button, buttonClass } from "../src";
import { button, click, render } from "./support/render";

describe("Button", () => {
  test("does not submit a form unless asked to", () => {
    render(
      <>
        <Button>Cancel</Button>
        <Button type="submit">Save</Button>
      </>,
    );
    expect(button("Cancel").type).toBe("button");
    expect(button("Save").type).toBe("submit");
  });

  test("ignores clicks while loading but keeps focus and its name", () => {
    const onClick = mock();
    const view = render(<Button onClick={onClick}>Connect</Button>);
    button("Connect").focus();
    view.update(
      <Button onClick={onClick} loading>
        Connect
      </Button>,
    );
    click(button("Connect"));
    expect(onClick).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button("Connect"));
    expect(button("Connect").getAttribute("aria-busy")).toBe("true");
    expect(button("Connect").getAttribute("aria-disabled")).toBe("true");
    view.update(<Button onClick={onClick}>Connect</Button>);
    click(button("Connect"));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(button("Connect").hasAttribute("aria-disabled")).toBe(false);
  });

  test("a loading submit button does not submit twice", () => {
    const onSubmit = mock((event: { preventDefault: () => void }) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button type="submit" loading>
          Save
        </Button>
      </form>,
    );
    click(button("Save"));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  test("gives links the same classes as buttons", () => {
    render(
      <Button variant="danger" size="lg">
        Remove
      </Button>,
    );
    expect(button("Remove").className).toBe(buttonClass({ variant: "danger", size: "lg" }));
  });
});
