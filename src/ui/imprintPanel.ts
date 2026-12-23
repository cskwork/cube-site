/** 글자 새기기: one line of text in the middle of the selected face. */

import { FACE_LABELS_KO, IMPRINT_MAX_CHARS, updateFace, type AppState, type Store } from "../app/state";
import { el, on } from "../util/dom";
import { rowField, section, toLongHex } from "./fields";
import type { LiveEdit } from "./tools";

const FONT_PRESETS = [
  { label: "Pretendard", value: '"Pretendard Variable", "Apple SD Gothic Neo", system-ui, sans-serif' },
  { label: "Apple Gothic", value: '"Apple SD Gothic Neo", system-ui, sans-serif' },
  { label: "Mono", value: 'ui-monospace, "SF Mono", Menlo, monospace' },
  { label: "Serif", value: 'ui-serif, "Apple SD Gothic Neo", Georgia, serif' }
];

/** Everything this panel shows. When it is unchanged there is nothing to rebuild. */
export function imprintPanelKey(s: AppState): string {
  return JSON.stringify([s.selectedFace, s.fontFamily, s.faces[s.selectedFace].imprint]);
}

export function renderImprint(body: HTMLElement, store: Store, live: LiveEdit): void {
  const s = store.get();
  const cur = s.faces[s.selectedFace].imprint ?? {
    text: "", color: "#0e1330", glow: 0.1, size: 64, fontFamily: s.fontFamily
  };

  const text = el("input", {
    type: "text", class: "input", maxlength: IMPRINT_MAX_CHARS,
    placeholder: "예: 내 큐브 ✨", value: cur.text, "aria-label": "새길 글자"
  });
  const color = el("input", { type: "color", class: "swatch", value: toLongHex(cur.color), "aria-label": "글자 색" });
  const size = el("input", { type: "range", class: "slider", min: 16, max: 120, step: 1, value: cur.size, "aria-label": "글자 크기" });
  const glow = el("input", { type: "range", class: "slider", min: 0, max: 100, step: 1, value: Math.round(cur.glow * 100), "aria-label": "글자 발광" });
  const known = FONT_PRESETS.some((f) => f.value === cur.fontFamily);
  const font = el("select", { class: "select", "aria-label": "글자체" }, [
    known ? null : el("option", { value: cur.fontFamily, selected: true }, ["받은 글자체"]),
    ...FONT_PRESETS.map((f) => el("option", { value: f.value, selected: cur.fontFamily === f.value }, [f.label]))
  ]);

  const write = (): void => live(() => store.update((st) => updateFace(st, st.selectedFace, (f) => {
    const { imprint: _old, ...rest } = f;
    if (!text.value.trim()) return rest;
    return {
      ...rest,
      imprint: {
        text: text.value,
        color: color.value,
        size: Number(size.value),
        glow: Number(glow.value) / 100,
        fontFamily: font.value
      }
    };
  })));
  [text, color, size, glow].forEach((n) => on(n, "input", write));
  on(font, "change", write);

  body.append(
    section(`${FACE_LABELS_KO[s.selectedFace]}면에 글자 새기기`, [
      rowField("문구", text),
      rowField("글자체", font),
      rowField("색", color),
      rowField("크기", size),
      rowField("발광", glow)
    ]),
    el("p", { class: "hint" }, [
      `글자는 면 가운데에 새겨져요. ${IMPRINT_MAX_CHARS}자까지 쓸 수 있고, 길면 면에 맞게 작아져요. 다른 면에 쓰려면 큐브에서 그 면을 눌러요.`
    ])
  );
}
