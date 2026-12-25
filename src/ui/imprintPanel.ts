/** 글자 새기기: one line of text on the selected face. */

import { FACE_LABELS_KO, IMPRINT_MAX_CHARS, updateFace, type AppState, type FaceImprint, type Store } from "../app/state";
import { shownMode, siteHidesDecoration } from "../app/sites";
import { NUDGE_STEP } from "../app/stickers";
import { imprintBox, moveImprint } from "../dice/imprint";
import { IMPRINT_FONTS, imprintFont } from "../dice/imprintFonts";
import { el, on } from "../util/dom";
import { colorField, section, sliderField } from "./fields";
import { icon, type IconName } from "./icons";
import type { LiveEdit } from "./tools";

/** Everything this panel shows. When it is unchanged there is nothing to rebuild. */
export function imprintPanelKey(s: AppState): string {
  const { u, v, ...text } = s.faces[s.selectedFace].imprint ?? ({} as Partial<FaceImprint>);
  return JSON.stringify([s.selectedFace, s.fontFamily, text, u === undefined && v === undefined]);
}

export function renderImprint(body: HTMLElement, store: Store, live: LiveEdit): void {
  const s = store.get();
  const saved = s.faces[s.selectedFace].imprint;
  /** What the controls show; with text in it, the same as what is on the face. */
  let draft: FaceImprint = saved ?? { text: "", color: "#0e1330", glow: 0.1, fontFamily: s.fontFamily, ...startPlace(s) };

  const onCube = (): FaceImprint | undefined => store.get().faces[store.get().selectedFace].imprint;
  const edit = (patch: Partial<FaceImprint>): void => {
    const { u, v } = onCube() ?? draft; // dragging on the cube moves the text without this panel
    draft = { ...draft, u, v, ...patch };
    live(() => store.update((st) => updateFace(st, st.selectedFace, (f) => {
      const { imprint: _old, ...rest } = f;
      return draft.text.trim() ? { ...rest, imprint: draft } : rest;
    })));
  };

  const text = el("input", {
    type: "text", class: "input input--wide", maxlength: IMPRINT_MAX_CHARS,
    placeholder: "예: 내 큐브 ✨", value: draft.text, "aria-label": "새길 글자", "data-fk": "imprint-text"
  });
  const isFull = (im: FaceImprint): boolean => im.text.trim() !== "" && imprintBox(im).full;
  const sizeText = (size: number): string => (isFull({ ...draft, size }) ? "면에 꽉 찼어요" : String(size));
  const size = sliderField({
    label: "글자 크기", value: draft.size, min: 16, max: 120, format: sizeText,
    // Past the full width nothing changes on the cube, so it is not an edit to undo either.
    onInput: (v) => { if (!(isFull(draft) && isFull({ ...draft, size: v }))) edit({ size: v }); }
  });
  on(text, "input", () => {
    edit({ text: text.value });
    size.querySelector(".readout")!.textContent = sizeText(draft.size);
    place.hidden = !text.value.trim();
  });

  const fonts = el("div", { class: "font-grid", role: "group", "aria-label": "글자체" }, [
    imprintFont(draft.fontFamily) ? null : fontKey("received", "받은 글자체", true),
    ...IMPRINT_FONTS.map((f) => {
      const b = fontKey(f.id, f.label, f === imprintFont(draft.fontFamily));
      // The key is drawn in its own lettering.
      f.css().catch(() => { /* offline: the name in the usual lettering is enough */ });
      on(b, "click", () => {
        edit({ fontFamily: f.value });
        fonts.querySelectorAll("button").forEach((k) => k.setAttribute("aria-pressed", String(k === b)));
        size.querySelector(".readout")!.textContent = sizeText(draft.size);
      });
      return b;
    })
  ]);

  const move = (name: IconName, label: string, du: number, dv: number): HTMLElement => {
    const b = el("button", { type: "button", class: "key key--icon", "data-fk": `text-${name}`, "aria-label": label, title: label }, [icon(name, 20)]);
    on(b, "click", () => {
      const now = onCube();
      if (!now) return;
      const box = imprintBox(now);
      const { u, v } = moveImprint(now, box.u + du, box.v + dv);
      edit({ u, v });
    });
    return b;
  };
  const middle = el("button", { type: "button", class: "key key--ghost", "data-fk": "text-middle" }, ["가운데로"]);
  on(middle, "click", () => edit({ u: undefined, v: undefined }));
  const place = el("div", { class: "field" }, [
    el("span", { class: "field__label" }, ["글자 자리"]),
    el("div", { class: "row row--wrap" }, [
      move("left", "글자를 왼쪽으로", -NUDGE_STEP, 0),
      move("up", "글자를 위로", 0, -NUDGE_STEP),
      move("down", "글자를 아래로", 0, NUDGE_STEP),
      move("right", "글자를 오른쪽으로", NUDGE_STEP, 0),
      middle
    ]),
    el("p", { class: "hint" }, ["큐브에서 글자를 끌어도 옮겨져요."])
  ]);
  place.hidden = !draft.text.trim();

  body.append(
    section(`${FACE_LABELS_KO[s.selectedFace]}면에 글자 새기기`, [
      text,
      el("div", { class: "field" }, [el("span", { class: "field__label" }, ["글자체"]), fonts]),
      size,
      place,
      colorField("글자 색", draft.color, (color) => edit({ color })),
      sliderField({
        label: "글자 빛", value: Math.round(draft.glow * 100), min: 0, max: 100, unit: "%",
        onInput: (v) => edit({ glow: v / 100 })
      })
    ]),
    el("p", { class: "hint" }, [
      s.selectedFace === s.liveFace && siteHidesDecoration({ ...s, faces: s.faces.map((f) => ({ ...f, imprint: draft })) })
        ? "사이트가 있는 면이에요. 글자를 새기면 큐브를 열 때 글자가 먼저 보여요."
        : `${IMPRINT_MAX_CHARS}자까지 쓸 수 있어요. 다른 면에 쓰려면 큐브에서 그 면을 눌러요.`
    ])
  );
}

/** New text starts in the middle, or under the card where the card would hide it. */
function startPlace(s: AppState): Pick<FaceImprint, "size" | "v"> {
  return s.selectedFace === s.liveFace && shownMode(s) === "card" ? { size: 32, v: 0.91 } : { size: 64 };
}

function fontKey(id: string, label: string, pressed: boolean): HTMLButtonElement {
  return el("button", { type: "button", class: "font-key", "data-font": id, "data-fk": `font-${id}`, "aria-pressed": String(pressed) }, [label]);
}
