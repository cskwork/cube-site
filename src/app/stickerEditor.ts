/**
 * Sticker commands for the selected face. The key bar, the panel, the keyboard
 * and dragging on the cube all go through here, so they behave the same.
 */

import { wordsOnFace } from "../dice/siteCardBox";
import type { History } from "./history";
import type { Selection } from "./selection";
import { updateFace, type FaceId, type FaceSticker, type FaceState, type Store } from "./state";
import {
  addSticker, duplicateSticker, findSticker, isFaceFull, nudgeSticker, patchSticker, raiseSticker,
  removeSticker, scatterSticker, type StickerPatch
} from "./stickers";

export class StickerEditor {
  constructor(
    private readonly store: Store,
    private readonly selection: Selection,
    private readonly history?: History
  ) {
    // Undo, reset or another face can take the edited sticker away.
    store.subscribe(() => { if (!this.current()) selection.set(null); });
  }

  current(): FaceSticker | undefined {
    return findSticker(this.face(), this.selection.get());
  }

  /** False when the face is full. */
  add(glyph: string, at?: { faceId: FaceId; u: number; v: number }): boolean {
    const s = this.store.get();
    const faceId = at?.faceId ?? s.selectedFace;
    if (isFaceFull(s.faces[faceId])) return false;
    const sticker = { ...scatterSticker(glyph, wordsOnFace(s.faces[faceId], faceId === s.liveFace)), ...(at ? { u: at.u, v: at.v } : {}) };
    this.history?.checkpoint();
    this.store.update((st) => ({ ...updateFace(st, faceId, (f) => addSticker(f, sticker)), selectedFace: faceId }));
    this.selection.set(sticker.id);
    return true;
  }

  select(faceId: FaceId, id: string): void {
    this.selection.set(null);
    if (this.store.get().selectedFace !== faceId) this.store.update((s) => ({ ...s, selectedFace: faceId }));
    this.selection.set(id);
  }

  deselect(): void { this.selection.set(null); }

  patch(patch: StickerPatch): void {
    this.edit((f, id) => patchSticker(f, id, patch));
  }

  scaleBy(factor: number): void {
    const st = this.current();
    if (st) this.patch({ scale: Math.round(st.scale * factor * 100) / 100 });
  }

  /** Keeps the angle inside -180..180, the range of the slider. */
  rotateBy(degrees: number): void {
    const st = this.current();
    if (!st) return;
    this.patch({ rotation: ((((st.rotation + degrees + 180) % 360) + 360) % 360) - 180 });
  }

  nudge(du: number, dv: number): void {
    this.edit((f, id) => nudgeSticker(f, id, du, dv));
  }

  raise(): void { this.edit(raiseSticker); }

  /** False when the face is full. */
  duplicate(): boolean {
    const id = this.selection.get();
    const copied = id ? duplicateSticker(this.face(), id) : null;
    if (!copied) return false;
    this.history?.checkpoint();
    this.edit(() => copied.face);
    this.selection.set(copied.id);
    return true;
  }

  remove(): void {
    this.history?.checkpoint();
    this.edit(removeSticker);
  }

  private face(): FaceState {
    const s = this.store.get();
    return s.faces[s.selectedFace];
  }

  private edit(fn: (f: FaceState, id: string) => FaceState): void {
    const id = this.selection.get();
    if (!id) return;
    const s = this.store.get();
    const next = updateFace(s, s.selectedFace, (f) => fn(f, id));
    if (next !== s) this.store.set(next);
  }
}
