/**
 * Everything around the viewfinder: the address strip (which site is on the
 * cube), how that site is shown and the view keys. Loading is in siteLoading.ts.
 */

import type { Selection } from "../app/selection";
import { onChange, type LiveMode, type Store } from "../app/state";
import type { StickerEditor } from "../app/stickerEditor";
import type { ViewController } from "../app/viewController";
import type { SceneHandles } from "../dice/scene";
import { detectMode } from "../htmlCanvas/adapter";
import { el, on } from "../util/dom";
import { normalizeUrl, readableUrl } from "../util/url";
import { icon } from "./icons";
import { HTML_IN_CANVAS_DOCS } from "./messages";
import { watchSiteLoading } from "./siteLoading";
import { StageNote } from "./stageNote";
import { createStickerBar } from "./stickerBar";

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

const MODES: { id: LiveMode; label: string }[] = [
  { id: "iframe", label: "실제 사이트" },
  { id: "card", label: "스타일 카드" },
  { id: "html-canvas", label: "HTML-in-Canvas" }
];

export function createStageChrome(deps: StageDeps): StageChrome {
  const note = new StageNote(deps.viewfinder.appendChild(el("div", { class: "note-slot" })));
  addTurnKeys(deps);
  const siteEntered = watchSiteLoading({ store: deps.store, iframe: deps.scene.iframe, viewfinder: deps.viewfinder, note });
  const { form, message } = createAddressStrip(deps, siteEntered);
  return {
    bar: el("div", { class: "viewfinder-bar" }, [form, message]),
    keys: createKeyRow(deps),
    note
  };
}

// ---------- address strip ----------

function createAddressStrip(
  { store, scene, view }: StageDeps, siteEntered: () => void
): { form: HTMLElement; message: HTMLElement } {
  const input = el("input", {
    type: "url",
    id: "site-url",
    class: "address__input",
    autocomplete: "url",
    spellcheck: "false",
    enterkeyhint: "go",
    placeholder: "example.com",
    value: readableUrl(store.get().targetUrl),
    "aria-describedby": "site-url-msg"
  });
  const message = el("p", { id: "site-url-msg", class: "address__msg", role: "alert" });
  const open = el("a", {
    class: "address__open",
    target: "_blank",
    rel: "noopener noreferrer",
    href: store.get().targetUrl,
    "aria-label": "이 사이트를 새 탭에서 열기",
    title: "새 탭에서 열기"
  }, [icon("external", 18)]);
  // novalidate: the browser's own check rejects "example.com", which this field accepts.
  const form = el("form", { class: "address", novalidate: true, "aria-label": "큐브에 띄울 사이트" }, [
    el("label", { class: "address__label", for: "site-url" }, [
      icon("live", 18), el("span", { class: "sr-only" }, ["큐브에 띄울 사이트 주소"])
    ]),
    input,
    open,
    el("button", { type: "submit", class: "key key--ink" }, ["띄우기"])
  ]);

  const setError = (text: string): void => {
    message.textContent = text;
    if (text) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  };

  on(form, "submit", (ev) => {
    ev.preventDefault();
    const url = normalizeUrl(input.value);
    if (!url) {
      setError(input.value.trim() ? "주소를 확인해 주세요. 예: example.com" : "띄울 사이트 주소를 적어 주세요. 예: example.com");
      input.focus();
      return;
    }
    setError("");
    input.value = readableUrl(url);
    input.blur(); // closes the phone keyboard so the cube is visible
    // Older links store the address as it was typed ("https://example.com"), so compare like with like.
    if (url === normalizeUrl(store.get().targetUrl)) {
      scene.setTargetUrl(url); // same address again means "reload it"
      view.showSite();
    } else {
      store.update((s) => ({ ...s, targetUrl: url }));
    }
    siteEntered();
  });
  on(input, "input", () => setError(""));
  on(input, "focus", () => input.select());
  onChange(store, (s) => s.targetUrl, (url) => {
    input.value = readableUrl(url);
    open.href = url;
    setError("");
  });

  return { form, message };
}

// ---------- key row: view keys, site mode, sticker keys ----------

function createKeyRow({ store, selection, stickers, view }: StageDeps): HTMLElement {
  const siteBtn = viewKey("front", "사이트 보기", () => { selection.set(null); view.showSite(); });
  const cubeBtn = viewKey("cube", "큐브 보기", () => view.showCube());
  const syncView = (): void => {
    siteBtn.setAttribute("aria-pressed", String(view.showingSite()));
    cubeBtn.setAttribute("aria-pressed", String(!view.showingSite()));
  };
  view.subscribe(syncView);
  syncView();

  const native = detectMode() === "native";
  const modes = MODES.map(({ id, label }) => {
    const gated = id === "html-canvas" && !native;
    const b = el("button", {
      type: "button",
      class: "seg__item" + (gated ? " seg__item--gated" : ""),
      disabled: gated,
      "aria-label": label,
      title: gated
        ? "Chrome 플래그(chrome://flags/#canvas-draw-element)나 Origin Trial이 켜진 브라우저에서만 쓸 수 있는 실험 기능이에요."
        : undefined
    }, id === "html-canvas" ? [el("span", { class: "seg__prefix" }, ["HTML-in-"]), "Canvas"] : [label]);
    on(b, "click", () => {
      if (store.get().liveMode === id) view.showSite();
      else store.update((s) => ({ ...s, liveMode: id }));
    });
    return { id, b };
  });
  const syncMode = (mode: LiveMode): void =>
    modes.forEach(({ id, b }) => b.setAttribute("aria-pressed", String(id === mode)));
  syncMode(store.get().liveMode);
  onChange(store, (s) => s.liveMode, syncMode);

  const viewKeys = el("div", { class: "view-keys" }, [
    el("div", { class: "view-keys__group", role: "group", "aria-label": "큐브 시점" }, [siteBtn, cubeBtn]),
    el("div", { class: "seg", role: "group", "aria-label": "사이트 면 보기 방식" }, modes.map(({ b }) => b)),
    el("p", { class: "status-chip" + (native ? " is-on" : "") }, [
      el("span", { class: "status-chip__dot", "aria-hidden": "true" }),
      el("span", {}, [native ? "HTML-in-Canvas 사용 가능" : "HTML-in-Canvas 꺼짐"]),
      el("a", { href: HTML_IN_CANVAS_DOCS, target: "_blank", rel: "noopener noreferrer" }, ["자세히"])
    ])
  ]);

  const stickerBar = createStickerBar(stickers);
  const row = el("div", { class: "key-row" }, [viewKeys, stickerBar]);
  const syncBar = (): void => {
    const editing = selection.get() !== null;
    const hadFocus = stickerBar.contains(document.activeElement);
    viewKeys.hidden = editing;
    stickerBar.hidden = !editing;
    if (hadFocus && !editing) cubeBtn.focus();
  };
  selection.subscribe(syncBar);
  syncBar();
  return row;
}

function viewKey(name: Parameters<typeof icon>[0], label: string, run: () => void): HTMLButtonElement {
  const b = el("button", { type: "button", class: "key key--view", "aria-label": label, title: label }, [
    icon(name, 18), el("span", { class: "key__label" }, [label])
  ]);
  on(b, "click", run);
  return b;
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
