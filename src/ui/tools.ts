/** The control screen: step tabs, the active panel, and the footer keys. */

import type { History } from "../app/history";
import { Selection } from "../app/selection";
import { Shelf } from "../app/shelf";
import { defaultState, type FaceId, type Store } from "../app/state";
import { StickerEditor } from "../app/stickerEditor";
import { el, on } from "../util/dom";
import { decoPanelKey, renderDeco } from "./decoPanel";
import { icon } from "./icons";
import { imprintPanelKey, renderImprint } from "./imprintPanel";
import type { PrintDeps } from "./printPanel";
import { copyShareLink } from "./shareActions";
import { renderShare } from "./sharePanel";
import { openCube, renderShelf } from "./shelfPanel";

/**
 * Runs a store edit made by a control that must survive it (a slider mid-drag,
 * a text field mid-word): the panel is not rebuilt for that edit.
 */
export type LiveEdit = (edit: () => void) => void;

export interface ToolsOptions {
  selection?: Selection;
  stickers?: StickerEditor;
  shelf?: Shelf;
  /** Undo/redo stack; when absent the history keys are omitted. */
  history?: History;
  /** 네컷 출력 renderer; when absent the print section is omitted. */
  print?: PrintDeps;
  /** Turns the cube to a face; absent when there is no stage. */
  showFace?: (face: FaceId) => void;
  /** Shown above the tabs while a received cube is around. */
  received?: HTMLElement;
}

type TabId = "deco" | "imprint" | "share" | "shelf";

const TABS: { id: TabId; label: string }[] = [
  { id: "deco", label: "꾸미기" },
  { id: "imprint", label: "글자 새기기" },
  { id: "share", label: "공유" },
  { id: "shelf", label: "보관함" }
];

export function createTools(store: Store, opts: ToolsOptions = {}): { root: HTMLElement; openImprint: () => void } {
  const { history } = opts;
  const selection = opts.selection ?? new Selection();
  const stickers = opts.stickers ?? new StickerEditor(store, selection, history);
  const showFace = opts.showFace ?? (() => {});
  const shelf = opts.shelf ?? new Shelf(null);

  let activeTab: TabId = "deco";
  /** Brings the active panel up to date with the store. Set by renderBody. */
  let refresh: () => void = () => {};
  let editing = false;
  const live: LiveEdit = (edit) => {
    editing = true;
    try { edit(); } finally { editing = false; }
  };

  const body = el("div", { class: "tools-body", id: "tools-body", role: "tabpanel", "aria-labelledby": "tab-deco", tabindex: -1 });

  /** Rebuilds a panel only when something it shows has changed, and keeps keyboard focus. */
  function rebuilding(key: () => string, render: () => void): () => void {
    let shown = key();
    render();
    return () => {
      const next = key();
      if (next === shown) return;
      shown = next;
      if (editing) return;
      const focused = body.contains(document.activeElement)
        ? (document.activeElement as HTMLElement).dataset.fk
        : undefined;
      body.replaceChildren();
      render();
      if (focused) body.querySelector<HTMLElement>(`[data-fk="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
    };
  }

  function renderBody(): void {
    body.replaceChildren();
    if (activeTab === "deco") {
      refresh = rebuilding(
        () => decoPanelKey(store.get(), selection.get()),
        () => renderDeco(body, { store, selection, stickers, live, showFace })
      );
    } else if (activeTab === "imprint") {
      refresh = rebuilding(() => imprintPanelKey(store.get()), () => renderImprint(body, store, live));
    } else if (activeTab === "share") {
      refresh = renderShare(body, store, opts.print);
    } else {
      refresh = renderShelf(body, { store, shelf, history });
    }
  }

  // ---------- tabs ----------
  const count = el("span", { class: "step__count" });
  const tabBtns = TABS.map(({ id, label }, i) => {
    const b = el("button", { type: "button", role: "tab", id: `tab-${id}`, class: "step", "aria-controls": "tools-body" }, [
      el("span", { class: "step__num", "aria-hidden": "true" }, [id === "shelf" ? icon("shelf", 16) : String(i + 1)]),
      el("span", { class: "step__label" }, [label]),
      id === "shelf" ? count : null
    ]);
    on(b, "click", () => selectTab(id));
    on(b, "keydown", (ev) => {
      const { key } = ev as KeyboardEvent;
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[key];
      if (next === undefined) return;
      ev.preventDefault();
      const at = (next + TABS.length) % TABS.length;
      selectTab(TABS[at].id);
      tabBtns[at].focus();
    });
    return b;
  });

  function syncTabs(): void {
    TABS.forEach(({ id }, i) => {
      tabBtns[i].setAttribute("aria-selected", String(id === activeTab));
      tabBtns[i].tabIndex = id === activeTab ? 0 : -1;
    });
    body.setAttribute("aria-labelledby", `tab-${activeTab}`);
  }

  function selectTab(id: TabId): void {
    activeTab = id;
    if (id !== "deco") selection.set(null);
    syncTabs();
    renderBody();
    body.scrollTop = 0;
  }

  function syncCount(): void {
    const n = shelf.list().length;
    count.textContent = n ? String(n) : "";
    count.setAttribute("aria-label", n ? `${n}개` : "");
  }

  // ---------- footer ----------
  const resetBtn = el("button", {
    type: "button", class: "key key--ghost", "aria-label": "처음 상태로 되돌리기", title: "처음부터"
  }, [icon("reset", 18), el("span", { class: "key__label" }, ["처음부터"])]);
  on(resetBtn, "click", () => {
    openCube({ store, history }, defaultState(), "처음 상태로 돌렸어요.");
  });

  const shareBtn = el("button", { type: "button", class: "key key--lemon" }, [
    icon("link", 18), el("span", {}, ["공유 링크 복사"])
  ]);
  on(shareBtn, "click", () => void copyShareLink(store));

  const root = el("aside", { class: "tools-panel app-tools", "aria-label": "꾸미기 패널" }, [
    el("header", { class: "tools-brand" }, [
      el("h1", { class: "brand" }, ["Cube Site"]),
      el("p", { class: "brand__sub" }, ["좋아하는 사이트로 큐브를 꾸며요"])
    ]),
    opts.received ?? null,
    el("div", { class: "tools-tabs", role: "tablist", "aria-label": "꾸미기 단계" }, tabBtns),
    body,
    el("div", { class: "tools-footer" }, [
      el("div", { class: "row" }, [history ? historyKeys(history) : null, resetBtn]),
      shareBtn
    ])
  ]);

  syncTabs();
  syncCount();
  renderBody();

  store.subscribe(() => refresh());
  selection.subscribe(() => {
    if (selection.get() !== null && activeTab !== "deco") selectTab("deco");
    else refresh();
  });
  shelf.subscribe(() => { syncCount(); refresh(); });

  return { root, openImprint: () => { if (activeTab !== "imprint") selectTab("imprint"); } };
}

function historyKeys(history: History): HTMLElement {
  const undo = el("button", { type: "button", class: "key key--icon", "aria-label": "되돌리기 (Ctrl+Z)", title: "되돌리기" }, [icon("undo", 18)]);
  const redo = el("button", { type: "button", class: "key key--icon", "aria-label": "다시 하기 (Ctrl+Shift+Z)", title: "다시 하기" }, [icon("redo", 18)]);
  const depth = el("span", { class: "history-depth", "aria-hidden": "true" });
  on(undo, "click", () => history.undo());
  on(redo, "click", () => history.redo());
  const sync = (): void => {
    undo.disabled = !history.canUndo;
    redo.disabled = !history.canRedo;
    depth.textContent = history.undoDepth > 0 ? String(history.undoDepth) : "";
  };
  history.subscribe(sync);
  sync();
  return el("div", { class: "history-keys", role: "group", "aria-label": "편집 기록" }, [undo, depth, redo]);
}
