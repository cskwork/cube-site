import { readFileSync } from "node:fs";
import { describe, it, expect, vi } from "vitest";
import { Selection } from "../app/selection";
import { Shelf } from "../app/shelf";
import { Store, defaultState } from "../app/state";
import { createTools } from "./tools";

/**
 * Regression guard for the tools panel rebuild bug: a continuous in-panel
 * edit (slider drag, color scrub, imprint typing) used to trigger a full
 * DOM rebuild via the store subscriber, replacing the very <input> being
 * edited — killing slider pointer-capture and stealing text focus. The fix
 * routes those edits through live(), which suppresses the rebuild, while
 * external state changes (cube face click, reset) must still rebuild.
 */
function fireInput(node: Element, value?: string): void {
  if (value !== undefined) (node as HTMLInputElement).value = value;
  node.dispatchEvent(new Event("input", { bubbles: true }));
}

function clickTab(root: HTMLElement, index: number): void {
  const tabs = root.querySelectorAll('[role="tab"]');
  (tabs[index] as HTMLButtonElement).dispatchEvent(new Event("click", { bubbles: true }));
}

describe("ui/tools rebuild behavior", () => {
  it("keeps the same slider element across a drag (no mid-edit rebuild)", () => {
    const store = new Store(defaultState());
    const { root } = createTools(store);

    const slider = root.querySelector(".slider");
    expect(slider).not.toBeNull();

    fireInput(slider!, "180"); // simulate one drag tick → live() update
    expect(root.contains(slider!)).toBe(true); // element survived, not replaced
  });

  it("keeps the same imprint text field across typing (focus preserved)", () => {
    const store = new Store(defaultState());
    const { root } = createTools(store);
    clickTab(root, 1); // switch to 글자 새기기

    const textInput = root.querySelector('input[type="text"]');
    expect(textInput).not.toBeNull();

    fireInput(textInput!, "내 큐브");
    expect(root.contains(textInput!)).toBe(true);
  });

  it("still rebuilds the panel on an external state change (cube face click)", () => {
    const store = new Store(defaultState());
    const { root } = createTools(store);

    const slider = root.querySelector(".slider");
    // An external update (e.g. selecting a different face on the cube) goes
    // through store.update directly, NOT live() — the panel must rebuild so it
    // reflects the newly-selected face.
    store.update((st) => ({ ...st, selectedFace: 0 }));
    expect(root.contains(slider!)).toBe(false); // old DOM was rebuilt
  });
});

describe("ui/tools stickers and shelf", () => {
  const setup = () => {
    const store = new Store(defaultState());
    const selection = new Selection();
    const shelf = new Shelf(memoryStorage());
    const showFace = vi.fn();
    const { root } = createTools(store, { selection, shelf, showFace });
    document.body.replaceChildren(root);
    return { store, selection, shelf, showFace, root };
  };
  const click = (root: HTMLElement, selector: string): void => root.querySelector<HTMLElement>(selector)!.click();

  it("adds a sticker, shows its controls, and keeps focus on the key that was pressed", () => {
    const { root, selection } = setup();
    const add = root.querySelector<HTMLElement>('[data-fk="add-🌸"]')!;
    add.focus();
    add.click();
    expect(selection.get()).not.toBeNull();
    expect(root.querySelectorAll(".sticker-chip--placed")).toHaveLength(1);
    expect(root.querySelector(".sticker-details")).not.toBeNull();
    expect((document.activeElement as HTMLElement).dataset.fk).toBe("add-🌸");
  });

  it("turns to a face even when it is already the selected one", () => {
    const { root, showFace } = setup();
    click(root, '[data-fk="face-4"]');
    expect(showFace).toHaveBeenCalledWith(4);
  });

  it("returns to the sticker controls when a sticker is picked on the cube", () => {
    const { root, store, selection } = setup();
    click(root, '[data-fk="add-🌸"]');
    const id = selection.get();
    clickTab(root, 2);
    expect(selection.get()).toBeNull();
    selection.set(id);
    expect(root.querySelector("#tab-deco")!.getAttribute("aria-selected")).toBe("true");
    expect(store.get().faces[4].stickers).toHaveLength(1);
  });

  it("keeps the current cube, then brings it back after a change", () => {
    const { root, store, shelf } = setup();
    clickTab(root, 3);
    root.querySelector<HTMLInputElement>(".keep-form input")!.value = "처음";
    root.querySelector(".keep-form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    expect(shelf.list().map((c) => c.name)).toEqual(["처음"]);
    store.update((s) => ({ ...s, hue: 7 }));
    click(root, ".shelf-card__open");
    expect(store.get().hue).toBe(defaultState().hue);
  });

  it("gives every control on every tab the scroll margin that keeps keyboard focus in sight", () => {
    const { root } = setup();
    const layoutCss = readFileSync("src/styles/layout.css", "utf8");
    const selector = /([^{}]+)\{\s*scroll-margin-top/.exec(layoutCss.replace(/\/\*[\s\S]*?\*\//g, ""))![1]!.trim();
    click(root, '[data-fk="add-🌸"]');
    const kinds = new Set<string>();
    for (let tab = 0; tab < 4; tab++) {
      clickTab(root, tab);
      if (tab === 3) root.querySelector(".keep-form")!.dispatchEvent(new Event("submit", { cancelable: true }));
      for (const control of root.querySelectorAll(".tools-tabs, .tools-body")) {
        for (const node of control.querySelectorAll("button, input, select, textarea, a, summary, [tabindex]")) {
          kinds.add(node.tagName);
          expect(node.matches(selector), node.outerHTML).toBe(true);
        }
      }
    }
    expect([...kinds]).toEqual(expect.arrayContaining(["BUTTON", "INPUT", "SELECT"]));
  });

  it("does not reuse a link that went stale on the share panel", () => {
    const { root, store } = setup();
    clickTab(root, 2);
    const before = root.querySelector(".share-link")!.textContent;
    store.update((s) => ({ ...s, hue: 7 }));
    expect(root.querySelector(".share-link")!.textContent).not.toBe(before);
  });
});

function memoryStorage() {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); } };
}
