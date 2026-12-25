/** 꾸미기: theme, which face, stickers, colours. */

import type { Selection } from "../app/selection";
import { shownMode } from "../app/sites";
import {
  applyPreset, FACE_LABELS_KO, LIMITS, PRESETS, updateFace,
  type AppState, type FaceId, type FaceSticker, type PresetId, type Store
} from "../app/state";
import type { StickerEditor } from "../app/stickerEditor";
import { NUDGE_STEP } from "../app/stickers";
import { el, on } from "../util/dom";
import { colorField, section, sliderField } from "./fields";
import { icon, type IconName } from "./icons";
import { FACE_FULL_MESSAGE } from "./messages";
import { toast } from "./toast";
import type { LiveEdit } from "./tools";

const STICKERS = [
  "🌸", "🍑", "🍓", "⭐", "✨", "💖", "🪐", "🌈",
  "☁️", "🧋", "🐰", "🎀", "🍒", "🦄", "🍡", "💎",
  "🌟", "🍩", "🪩", "🧁", "🐻", "🎵", "🐾", "🌷"
];

export interface DecoDeps {
  store: Store;
  selection: Selection;
  stickers: StickerEditor;
  /** Runs an edit without rebuilding the panel under the control being dragged. */
  live: LiveEdit;
  /** Turns the cube to a face, also when that face was already the selected one. */
  showFace: (face: FaceId) => void;
}

/** Everything this panel shows. When it is unchanged there is nothing to rebuild. */
export function decoPanelKey(s: AppState, selectedId: string | null): string {
  const face = s.faces[s.selectedFace];
  const chosen = face.stickers.find((st) => st.id === selectedId);
  return JSON.stringify([
    s.preset, s.hue, s.glow, s.radius, s.accent, s.selectedFace, s.liveFace, shownMode(s), face.baseColor,
    face.stickers.map((st) => [st.id, st.glyph]), selectedId, chosen?.scale, chosen?.rotation
  ]);
}

export function renderDeco(body: HTMLElement, deps: DecoDeps): void {
  const { store, showFace } = deps;
  const s = store.get();
  body.append(
    section("테마", [presetGrid(store, s)]),
    section("꾸밀 면", [faceSelect(store, s, showFace), liveFaceRow(store, s)]),
    stickerSection(deps, s),
    colorSection(deps, s)
  );
}

function presetGrid(store: Store, s: AppState): HTMLElement {
  return el("div", { class: "preset-grid" }, (Object.keys(PRESETS) as PresetId[]).map((id) => {
    const btn = el("button", {
      class: "preset", type: "button", "data-preset": id, "data-fk": `preset-${id}`, "aria-pressed": String(s.preset === id)
    }, [el("span", { class: "preset__name" }, [PRESETS[id].label])]);
    on(btn, "click", () => store.update((st) => applyPreset(st, id)));
    return btn;
  }));
}

function faceSelect(store: Store, s: AppState, showFace: DecoDeps["showFace"]): HTMLElement {
  return el("div", { class: "face-select", role: "group", "aria-label": "큐브 면 선택" }, s.faces.map((_, i) => {
    const face = i as FaceId;
    const isLive = s.liveFace === face;
    const btn = el("button", {
      type: "button",
      class: "face-pill" + (isLive ? " face-pill--live" : ""),
      "data-fk": `face-${face}`,
      "aria-pressed": String(s.selectedFace === face),
      "aria-label": `${FACE_LABELS_KO[face]}면 선택${isLive ? " (사이트가 보이는 면)" : ""}`,
      title: isLive ? "사이트가 보이는 면" : undefined
    }, [isLive ? icon("live", 16) : null, el("span", {}, [FACE_LABELS_KO[face]])]);
    on(btn, "click", () => {
      showFace(face);
      if (store.get().selectedFace !== face) store.update((st) => ({ ...st, selectedFace: face }));
    });
    return btn;
  }));
}

function liveFaceRow(store: Store, s: AppState): HTMLElement {
  if (s.selectedFace === s.liveFace) {
    if (shownMode(s) === "card") return el("p", { class: "hint" }, ["사이트 카드가 있는 면이에요. 카드 위에도 꾸밀 수 있어요."]);
    return el("p", { class: "hint" }, ["사이트가 있는 면이에요. 여기를 꾸미면 큐브를 열 때 꾸민 모습이 먼저 보여요."]);
  }
  const btn = el("button", { type: "button", class: "key key--ghost", "data-fk": "move-site" }, [
    icon("live", 18), el("span", {}, [`${FACE_LABELS_KO[s.selectedFace]}면으로 사이트 옮기기`])
  ]);
  on(btn, "click", () => store.update((st) => ({ ...st, liveFace: st.selectedFace })));
  return btn;
}

// ---------- stickers ----------

function stickerSection(deps: DecoDeps, s: AppState): HTMLElement {
  const { store, stickers } = deps;
  const placed = s.faces[s.selectedFace].stickers;

  const tray = el("div", { class: "sticker-tray", role: "group", "aria-label": "붙일 스티커" }, STICKERS.map((glyph) => {
    const chip = el("button", {
      class: "sticker-chip", type: "button", "data-fk": `add-${glyph}`, "aria-label": `${glyph} 스티커 붙이기`
    }, [glyph]);
    on(chip, "click", () => { if (!stickers.add(glyph)) toast(FACE_FULL_MESSAGE, "warn"); });
    return chip;
  }));

  if (placed.length === 0) {
    return section(`${FACE_LABELS_KO[s.selectedFace]}면 스티커`, [
      tray, el("p", { class: "hint" }, ["스티커를 누르면 이 면에 붙어요. 큐브에서 끌어서 옮길 수 있어요."])
    ]);
  }
  const clear = el("button", { type: "button", class: "key key--ghost", "data-fk": "clear-stickers" }, [
    icon("trash", 16), el("span", {}, ["모두 떼기"])
  ]);
  on(clear, "click", () => store.update((st) => updateFace(st, st.selectedFace, (f) => ({ ...f, stickers: [] }))));

  return section(`${FACE_LABELS_KO[s.selectedFace]}면 스티커`, [
    tray,
    el("div", { class: "row row--space" }, [
      el("h3", { class: "field__label" }, [`붙인 스티커 ${placed.length}개`]), clear
    ]),
    placedList(deps, s.selectedFace, placed),
    stickerDetails(deps)
  ]);
}

function placedList({ selection, stickers }: DecoDeps, face: FaceId, placed: FaceSticker[]): HTMLElement {
  return el("div", { class: "placed-list", role: "group", "aria-label": "붙인 스티커. 고르면 옮기고 다듬을 수 있어요." },
    placed.map((st, i) => {
      const isSelected = st.id === selection.get();
      const chip = el("button", {
        type: "button",
        class: "sticker-chip sticker-chip--placed",
        "data-fk": `placed-${st.id}`,
        "aria-pressed": String(isSelected),
        "aria-label": `${i + 1}번째 ${st.glyph} 스티커 편집`
      }, [el("span", { class: "sticker-chip__glyph" }, [st.glyph])]);
      on(chip, "click", () => (isSelected ? stickers.deselect() : stickers.select(face, st.id)));
      return chip;
    }));
}

function stickerDetails({ stickers, live }: DecoDeps): HTMLElement | null {
  const st = stickers.current();
  if (!st) return null;
  const nudge = (name: IconName, label: string, du: number, dv: number): HTMLElement => {
    const b = el("button", { type: "button", class: "key key--icon", "data-fk": `nudge-${name}`, "aria-label": label, title: label }, [icon(name, 20)]);
    on(b, "click", () => stickers.nudge(du, dv));
    return b;
  };
  const raise = el("button", { type: "button", class: "key key--ghost", "data-fk": "raise" }, ["맨 앞으로"]);
  on(raise, "click", () => stickers.raise());
  const [minScale, maxScale] = LIMITS.stickerScale;
  return el("div", { class: "sticker-details", role: "group", "aria-label": `${st.glyph} 스티커 다듬기` }, [
    sliderField({
      label: "스티커 크기", value: Math.round(st.scale * 100), min: minScale * 100, max: maxScale * 100, unit: "%",
      onInput: (v) => live(() => stickers.patch({ scale: v / 100 }))
    }),
    sliderField({
      label: "스티커 기울기", value: Math.round(st.rotation), min: -180, max: 180, unit: "°",
      onInput: (v) => live(() => stickers.patch({ rotation: v }))
    }),
    el("div", { class: "row" }, [
      nudge("left", "스티커를 왼쪽으로", -NUDGE_STEP, 0),
      nudge("up", "스티커를 위로", 0, -NUDGE_STEP),
      nudge("down", "스티커를 아래로", 0, NUDGE_STEP),
      nudge("right", "스티커를 오른쪽으로", NUDGE_STEP, 0),
      raise
    ])
  ]);
}

// ---------- colours ----------

function colorSection({ store, live }: DecoDeps, s: AppState): HTMLElement {
  const set = (patch: Partial<AppState>): void => live(() => store.update((st) => ({ ...st, ...patch })));
  return section("색과 모양", [
    colorField(`${FACE_LABELS_KO[s.selectedFace]}면 색`, s.faces[s.selectedFace].baseColor, (baseColor) =>
      live(() => store.update((st) => updateFace(st, st.selectedFace, (f) => ({ ...f, baseColor }))))),
    colorField("테두리 빛 색", s.accent, (accent) => set({ accent })),
    sliderField({
      label: "테두리 빛 세기", value: Math.round(s.glow * 100), min: 0, max: 100, unit: "%",
      onInput: (v) => set({ glow: v / 100 })
    }),
    sliderField({
      label: "모서리 둥글기", value: Math.round(s.radius), min: LIMITS.radius[0], max: LIMITS.radius[1], unit: "px",
      onInput: (radius) => set({ radius })
    }),
    sliderField({
      label: "비치는 색조", value: Math.round(s.hue), min: LIMITS.hue[0], max: LIMITS.hue[1], unit: "°",
      onInput: (hue) => set({ hue })
    })
  ]);
}
