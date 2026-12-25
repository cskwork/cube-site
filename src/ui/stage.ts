/**
 * Everything around the viewfinder: the address strip (which site is on the
 * cube) and the keys that choose what to look at. Loading is in siteLoading.ts.
 */

import type { Selection } from "../app/selection";
import { isBlocked, shownMode, siteCard } from "../app/sites";
import { onChange, type Store } from "../app/state";
import type { StickerEditor } from "../app/stickerEditor";
import type { ViewController } from "../app/viewController";
import type { SceneHandles } from "../dice/scene";
import { el, on } from "../util/dom";
import { createAddressStrip } from "./addressStrip";
import { icon, type IconName } from "./icons";
import { watchSiteLoading } from "./siteLoading";
import { StageNote } from "./stageNote";
import { createStickerBar } from "./stickerBar";
import { toast } from "./toast";

export interface StageDeps {
  store: Store;
  selection: Selection;
  stickers: StickerEditor;
  view: ViewController;
  scene: SceneHandles;
  viewfinder: HTMLElement;
}

export interface StageChrome {
  bar: HTMLElement;
  keys: HTMLElement;
  note: StageNote;
}

/** The three things the stage can show. "iframe" also stands for the experimental mode, which lives in 공유. */
const LOOKS: { id: "cube" | "iframe" | "card"; name: IconName; label: string }[] = [
  { id: "cube", name: "cube", label: "큐브" },
  { id: "iframe", name: "front", label: "사이트" },
  { id: "card", name: "live", label: "카드" }
];

export function createStageChrome(deps: StageDeps): StageChrome {
  const note = new StageNote(deps.viewfinder.appendChild(el("div", { class: "note-slot" })));
  addTurnKeys(deps);
  const siteEntered = watchSiteLoading({ store: deps.store, iframe: deps.scene.iframe, viewfinder: deps.viewfinder, note });
  return {
    bar: createAddressStrip({ ...deps, siteEntered }),
    keys: createKeyRow(deps),
    note
  };
}

// ---------- key row: what to look at, or the sticker keys ----------

function createKeyRow({ store, selection, stickers, view }: StageDeps): HTMLElement {
  const keys = LOOKS.map(({ id, name, label }) => {
    const b = el("button", { type: "button", class: "seg__item", "aria-label": `${label} 보기` }, [icon(name, 18), el("span", {}, [label])]);
    on(b, "click", () => {
      selection.set(null);
      if (id === "cube") { view.showCube(); return; }
      const { targetUrl, liveMode } = store.get();
      if (id === "iframe" && isBlocked(targetUrl)) {
        toast(`${siteCard(targetUrl).name}: 큐브에 띄우는 걸 막아 둔 사이트라 카드로만 볼 수 있어요.`, "warn");
      }
      if (liveMode === id || (id === "iframe" && isBlocked(targetUrl))) view.showSite();
      else store.update((s) => ({ ...s, liveMode: id }));
    });
    return { id, b };
  });
  const syncKeys = (): void => {
    const mode = shownMode(store.get()) === "card" ? "card" : "iframe";
    const now = view.showingSite() ? mode : "cube";
    keys.forEach(({ id, b }) => b.setAttribute("aria-pressed", String(id === now)));
  };
  view.subscribe(syncKeys);
  onChange(store, shownMode, syncKeys);
  syncKeys();
  const cubeKey = keys[0].b;
  const viewKeys = el("div", { class: "view-keys" }, [
    el("div", { class: "seg", role: "group", "aria-label": "무엇을 볼까요" }, keys.map(({ b }) => b))
  ]);

  const stickerBar = createStickerBar(stickers);
  const row = el("div", { class: "key-row" }, [viewKeys, stickerBar]);
  const syncBar = (): void => {
    const editing = selection.get() !== null;
    const hadFocus = stickerBar.contains(document.activeElement);
    viewKeys.hidden = editing;
    stickerBar.hidden = !editing;
    if (hadFocus && !editing) cubeKey.focus();
  };
  selection.subscribe(syncBar);
  syncBar();
  return row;
}

/** Turn keys sit on the left and right edge of the viewfinder, where the turn goes. */
function addTurnKeys({ view, viewfinder }: StageDeps): void {
  for (const [name, label, turn] of [
    ["left", "왼쪽으로 돌리기", -Math.PI / 2],
    ["right", "오른쪽으로 돌리기", Math.PI / 2]
  ] as const) {
    const b = el("button", { type: "button", class: `turn-key turn-key--${name}`, "aria-label": label, title: label }, [icon(name, 22)]);
    on(b, "click", () => view.turn(turn));
    viewfinder.appendChild(b);
  }
}
