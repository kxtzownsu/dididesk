import { describe, expect, mock, test } from "bun:test";
import { Segmented, Switch } from "../src";
import { click, find, findAs, render } from "./support/render";

function descriptionOf(control: HTMLElement): string {
  const ids = control.getAttribute("aria-describedby")?.split(" ") ?? [];
  return ids.map((id) => document.getElementById(id)?.textContent ?? `missing ${id}`).join(" | ");
}

describe("Switch", () => {
  test("is a labelled native checkbox that reports its new state", () => {
    const onCheckedChange = mock();
    render(<Switch label="Share sound" description="Plays here." {...{ onCheckedChange }} />);
    const input = findAs(HTMLInputElement, "input[role=switch]");
    expect(findAs(HTMLLabelElement, "label").htmlFor).toBe(input.id);
    expect(descriptionOf(input)).toBe("Plays here.");
    click(input);
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);
    click(input);
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
  });
});

describe("Segmented", () => {
  test("shares one radio name, reports the picked value and leaves disabled options alone", () => {
    const onChange = mock();
    render(
      <Segmented
        label="Scaling"
        value="fit"
        onChange={onChange}
        options={[
          { value: "fit", label: "Fit" },
          { value: "actual", label: "Actual size" },
          { value: "fill", label: "Fill", disabled: true },
        ]}
      />,
    );
    const radios = [...document.querySelectorAll<HTMLInputElement>("input[type=radio]")];
    expect(new Set(radios.map((radio) => radio.name)).size).toBe(1);
    expect(radios.map((radio) => radio.checked)).toEqual([true, false, false]);
    click(find("input[value=fill]"));
    expect(onChange).not.toHaveBeenCalled();
    click(find("input[value=actual]"));
    expect(onChange).toHaveBeenCalledWith("actual");
  });
});
