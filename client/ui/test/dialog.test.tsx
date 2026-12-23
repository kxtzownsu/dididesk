import { describe, expect, mock, test } from "bun:test";
import { StrictMode } from "react";
import { Dialog } from "../src";
import { button, click, find, findAs, fire, render, settle } from "./support/render";

function cancel(): Event {
  return new Event("cancel", { cancelable: true });
}

describe("Dialog", () => {
  test("opens as a modal named by its title, and closes when told to", async () => {
    const onClose = mock();
    const view = render(<Dialog open={false} onClose={onClose} title="Rename" />);
    const dialog = findAs(HTMLDialogElement, "dialog");
    expect(dialog.open).toBe(false);
    view.update(<Dialog open onClose={onClose} title="Rename" description="For everyone." />);
    expect(dialog.open).toBe(true);
    const text = (name: string) =>
      document.getElementById(dialog.getAttribute(name) ?? "")?.textContent;
    expect(text("aria-labelledby")).toBe("Rename");
    expect(text("aria-describedby")).toBe("For everyone.");
    view.update(<Dialog open={false} onClose={onClose} title="Rename" />);
    await settle();
    expect(dialog.open).toBe(false);
    expect(dialog.textContent).toBe("");
    expect(onClose).not.toHaveBeenCalled();
  });

  test("asks to close on Escape, the close button and the backdrop", () => {
    const onClose = mock();
    render(
      <Dialog open onClose={onClose} title="Rename">
        <p id="inside">Body</p>
      </Dialog>,
    );
    const dialog = findAs(HTMLDialogElement, "dialog");
    expect(fire(dialog, cancel())).toBe(false);
    expect(onClose).toHaveBeenCalledTimes(1);
    click(button("Close"));
    expect(onClose).toHaveBeenCalledTimes(2);
    fire(dialog, new MouseEvent("mousedown", { bubbles: true }));
    fire(dialog, new MouseEvent("click", { bubbles: true }));
    expect(onClose).toHaveBeenCalledTimes(3);
    fire(find("#inside"), new MouseEvent("mousedown", { bubbles: true }));
    fire(dialog, new MouseEvent("click", { bubbles: true }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  test("stays put when it is not dismissible", () => {
    const onClose = mock();
    render(<Dialog open onClose={onClose} title="Removing" dismissible={false} />);
    const dialog = findAs(HTMLDialogElement, "dialog");
    expect(fire(dialog, cancel())).toBe(false);
    fire(dialog, new MouseEvent("mousedown", { bubbles: true }));
    fire(dialog, new MouseEvent("click", { bubbles: true }));
    expect(onClose).not.toHaveBeenCalled();
    expect(document.querySelector("dialog button")).toBeNull();
    dialog.close();
    fire(dialog, new Event("close"));
    expect(dialog.open).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });

  test("survives the double effects of strict mode without closing itself", async () => {
    const onClose = mock();
    render(
      <StrictMode>
        <Dialog open onClose={onClose} title="Rename" />
      </StrictMode>,
    );
    await settle();
    expect(findAs(HTMLDialogElement, "dialog").open).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });
});
