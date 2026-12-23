import { beforeEach, describe, expect, it } from "vitest";
import { History } from "./history";
import { Selection } from "./selection";
import { defaultState, Store } from "./state";
import { StickerEditor } from "./stickerEditor";

let store: Store, selection: Selection, history: History, editor: StickerEditor;
beforeEach(() => {
  store = new Store(defaultState());
  history = new History(store);
  selection = new Selection();
  editor = new StickerEditor(store, selection, history);
});

describe("app/stickerEditor", () => {
  it("selects what it adds, on the face it was dropped on", () => {
    editor.add("✨", { faceId: 2, u: 0.2, v: 0.8 });
    expect(store.get().selectedFace).toBe(2);
    expect(editor.current()).toMatchObject({ glyph: "✨", u: 0.2, v: 0.8 });
  });

  it("undoes quick steps one at a time: add, copy, remove", () => {
    editor.add("🌸");
    editor.duplicate();
    editor.remove();
    const count = (): number => store.get().faces[4].stickers.length;
    expect(count()).toBe(1);
    history.undo(); expect(count()).toBe(2);
    history.undo(); expect(count()).toBe(1);
    history.undo(); expect(count()).toBe(0);
  });

  it("lets go when undo, reset or another face takes the sticker away", () => {
    editor.add("🌸");
    history.undo();
    expect(selection.get()).toBeNull();
    editor.add("🌸");
    store.update((s) => ({ ...s, selectedFace: 0 }));
    expect(selection.get()).toBeNull();
  });

  it("keeps the angle inside the slider range however often it turns", () => {
    editor.add("🌸");
    editor.patch({ rotation: 170 });
    editor.rotateBy(15);
    expect(editor.current()!.rotation).toBe(-175);
  });

  it("does nothing without a selection", () => {
    const before = store.get();
    editor.remove(); editor.raise(); editor.nudge(1, 1); editor.scaleBy(2); editor.rotateBy(5);
    expect(editor.duplicate()).toBe(false);
    expect(store.get()).toBe(before);
  });
});
