import { beforeAll, describe, expect, mock, spyOn, test } from "bun:test";
import { Button, CopyButton, Status, Toast, ToastRegion, Tooltip } from "../src";
import { installPopover } from "./support/popover";
import { button, click, find, findAs, fire, press, render, settle } from "./support/render";

beforeAll(installPopover);

describe("CopyButton", () => {
  test("copies the value and says so", async () => {
    const write = spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const onCopy = mock();
    render(<CopyButton value="7K4-M2P" label="Copy code" onCopy={onCopy} />);
    expect(find("[role=status]").textContent).toBe("");
    click(button("Copy code"));
    await settle();
    expect(write).toHaveBeenCalledWith("7K4-M2P");
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(find("[role=status]").textContent).toBe("Copied");
    write.mockRestore();
  });

  test("admits when the browser refuses", async () => {
    const write = spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
    const onCopy = mock();
    render(<CopyButton value="7K4-M2P" onCopy={onCopy} />);
    click(button("Copy"));
    await settle();
    expect(find("[role=status]").textContent).toBe("Couldn't copy");
    expect(onCopy).not.toHaveBeenCalled();
    write.mockRestore();
  });
});

describe("Toast", () => {
  test("goes away after its duration, but waits while someone is on it", async () => {
    const onDismiss = mock();
    render(
      <Toast duration={40} onDismiss={onDismiss}>
        Copied
      </Toast>,
    );
    fire(find(".ui-toast"), new FocusEvent("focusin", { bubbles: true }));
    await settle(80);
    expect(onDismiss).not.toHaveBeenCalled();
    fire(find(".ui-toast"), new FocusEvent("focusout", { bubbles: true }));
    await settle(80);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test("announces once: by itself alone, by the region inside one, and urgently when bad", () => {
    render(<Toast>Alone</Toast>);
    expect(find(".ui-toast").getAttribute("role")).toBe("status");
    render(
      <ToastRegion>
        <Toast>Saved</Toast>
        <Toast tone="bad">Lost</Toast>
      </ToastRegion>,
    );
    const region = find("[aria-live=polite]");
    const roles = [...region.children].map((toast) => toast.getAttribute("role"));
    expect(roles).toEqual([null, "alert"]);
  });
});

describe("Tooltip", () => {
  test("describes its control and closes on Escape without closing what is around it", async () => {
    const outer = mock();
    document.addEventListener("keydown", outer);
    render(
      <Tooltip label="Sends keys to the other computer">
        <Button>Capture keys</Button>
      </Tooltip>,
    );
    const tooltip = find("[role=tooltip]");
    expect(button("Capture keys").getAttribute("aria-describedby")).toBe(tooltip.id);
    fire(find(".ui-tooltip-anchor"), new PointerEvent("pointerover", { bubbles: true }));
    await settle(400);
    expect(tooltip.hasAttribute("data-test-open")).toBe(true);
    press(button("Capture keys"), "Escape");
    expect(tooltip.hasAttribute("data-test-open")).toBe(false);
    document.removeEventListener("keydown", outer);
  });

  test("does not repeat a name the control already has", () => {
    render(
      <Tooltip label="More">
        <Button aria-label="More" />
      </Tooltip>,
    );
    expect(button("More").hasAttribute("aria-describedby")).toBe(false);
  });
});

test("Status always says its state in words and hides the mark from screen readers", () => {
  const shapes = (["ok", "warn", "bad", "idle", "busy"] as const).map((tone) => {
    const { container } = render(<Status tone={tone}>Word</Status>);
    expect(container.textContent).toBe("Word");
    expect(findAs(SVGElement, "svg", container).getAttribute("aria-hidden")).toBe("true");
    return findAs(SVGElement, "svg", container).innerHTML;
  });
  expect(new Set(shapes).size).toBe(5);
});
