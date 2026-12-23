import { describe, expect, mock, spyOn, test } from "bun:test";
import { CopyButton, Status } from "../src";
import { button, click, find, findAs, render, settle } from "./support/render";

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

test("Status always says its state in words and hides the mark from screen readers", () => {
  const shapes = (["ok", "warn", "bad", "idle", "busy"] as const).map((tone) => {
    const { container } = render(<Status tone={tone}>Word</Status>);
    expect(container.textContent).toBe("Word");
    expect(findAs(SVGElement, "svg", container).getAttribute("aria-hidden")).toBe("true");
    return findAs(SVGElement, "svg", container).innerHTML;
  });
  expect(new Set(shapes).size).toBe(5);
});
