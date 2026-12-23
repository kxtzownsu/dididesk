import { describe, expect, mock, test } from "bun:test";
import { Field, Input, Segmented, Select, Switch } from "../src";
import { click, find, findAs, render } from "./support/render";

function descriptionOf(control: HTMLElement): string {
  const ids = control.getAttribute("aria-describedby")?.split(" ") ?? [];
  return ids.map((id) => document.getElementById(id)?.textContent ?? `missing ${id}`).join(" | ");
}

describe("Field", () => {
  test("names the control and describes it with the hint and the error", () => {
    const view = render(
      <Field label="Code" hint="Six characters.">
        <Input />
      </Field>,
    );
    const input = findAs(HTMLInputElement, "input");
    expect(findAs(HTMLLabelElement, "label").htmlFor).toBe(input.id);
    expect(descriptionOf(input)).toBe("Six characters.");
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    const alert = find("[role=alert]");
    view.update(
      <Field label="Code" hint="Six characters." error="That code has expired.">
        <Input />
      </Field>,
    );
    expect(descriptionOf(input)).toBe("Six characters. | That code has expired.");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(find("[role=alert]")).toBe(alert);
  });

  test("keeps the description a control already has", () => {
    render(
      <>
        <p id="own">Own note</p>
        <Field label="Quality" hint="Hint">
          <Select aria-describedby="own">
            <option>Automatic</option>
          </Select>
        </Field>
      </>,
    );
    expect(descriptionOf(find("select"))).toBe("Own note | Hint");
  });

  test("labels a segmented control as a group", () => {
    render(
      <Field label="Scaling">
        <Segmented options={[{ value: "fit", label: "Fit" }]} value="fit" onChange={mock()} />
      </Field>,
    );
    const label = find("[role=radiogroup]").getAttribute("aria-labelledby") ?? "";
    expect(document.getElementById(label)?.textContent).toBe("Scaling");
  });
});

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
