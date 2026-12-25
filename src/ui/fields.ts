/** Small building blocks shared by the control-screen panels. */

import { el, on } from "../util/dom";

export function section(title: string, children: (Node | string | null)[]): HTMLElement {
  return el("section", { class: "group" }, [
    el("h2", { class: "group__title" }, [title]),
    el("div", { class: "group__body" }, children)
  ]);
}

export interface SliderSpec {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  /** Wording of the value beside the label; the number and its unit when absent. */
  format?: (v: number) => string;
  onInput: (v: number) => void;
}

export function sliderField({ label, value, min, max, unit = "", format = (v) => `${v}${unit}`, onInput }: SliderSpec): HTMLElement {
  const input = el("input", {
    type: "range", class: "slider", min, max, step: 1, value, "aria-label": label, "aria-valuetext": format(value)
  });
  const out = el("span", { class: "readout" }, [format(value)]);
  on(input, "input", () => {
    out.textContent = format(Number(input.value));
    input.setAttribute("aria-valuetext", out.textContent);
    onInput(Number(input.value));
  });
  return el("div", { class: "field" }, [
    el("div", { class: "row row--space" }, [el("span", { class: "field__label" }, [label]), out]),
    input
  ]);
}

export function rowField(label: string, control: HTMLElement): HTMLElement {
  return el("div", { class: "row row--space field-row" }, [el("span", { class: "field__label" }, [label]), control]);
}

export function colorField(label: string, value: string, onInput: (color: string) => void): HTMLElement {
  const input = el("input", { type: "color", class: "swatch", value: toLongHex(value), "aria-label": label });
  on(input, "input", () => onInput(input.value));
  return rowField(label, input);
}

/** <input type="color"> only accepts #rrggbb; shared cubes may carry #rgb. */
export function toLongHex(hex: string): string {
  return hex.length === 4 ? "#" + [...hex.slice(1)].map((c) => c + c).join("") : hex;
}
