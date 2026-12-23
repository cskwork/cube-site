import { describe, expect, it } from "vitest";
import { defaultState, type FaceState, type FaceSticker } from "./state";
import {
  addSticker, duplicateSticker, nudgeSticker, patchSticker, raiseSticker, removeSticker, stickerAt, STICKERS_PER_FACE
} from "./stickers";

const st = (id: string, over: Partial<FaceSticker> = {}): FaceSticker =>
  ({ id, glyph: "🌸", u: 0.5, v: 0.5, scale: 1, rotation: 0, ...over });
const face = (...stickers: FaceSticker[]): FaceState => ({ ...defaultState().faces[0], stickers });

describe("app/stickers", () => {
  it("keeps a moved sticker on the face and its size inside the limits", () => {
    const f = patchSticker(face(st("a")), "a", { u: 3, v: -1, scale: 99 });
    expect(f.stickers[0]).toMatchObject({ u: 0.97, v: 0.03, scale: 2.5 });
  });

  it("nudges by a step and leaves an unknown id alone", () => {
    const f = face(st("a"));
    expect(nudgeSticker(f, "a", 0.03, 0).stickers[0].u).toBeCloseTo(0.53);
    expect(nudgeSticker(f, "gone", 1, 1)).toBe(f);
    expect(removeSticker(f, "gone")).toBe(f);
  });

  it("copies beside the original, on the face even in a corner", () => {
    const { face: f, id } = duplicateSticker(face(st("a", { u: 0.97, v: 0.03 })), "a")!;
    expect(f.stickers).toHaveLength(2);
    expect(id).not.toBe("a");
    expect(f.stickers[1]).toMatchObject({ id, glyph: "🌸" });
    expect(f.stickers[1].u).toBeCloseTo(0.88);
    expect(f.stickers[1].v).toBeCloseTo(0.12);
  });

  it("stops at the per-face limit", () => {
    const full = face(...Array.from({ length: STICKERS_PER_FACE }, (_, i) => st(`s${i}`)));
    expect(addSticker(full, st("one-more"))).toBe(full);
    expect(duplicateSticker(full, "s0")).toBeNull();
  });

  it("picks the topmost sticker under a point, and raising changes which that is", () => {
    const f = face(st("under"), st("over", { u: 0.52 }));
    expect(stickerAt(f, 0.51, 0.5)?.id).toBe("over");
    expect(stickerAt(raiseSticker(f, "under"), 0.51, 0.5)?.id).toBe("under");
    expect(stickerAt(f, 0.9, 0.9)).toBeUndefined();
  });

  it("gives a tiny sticker a target a finger can hit", () => {
    expect(stickerAt(face(st("tiny", { scale: 0.4 })), 0.55, 0.5)?.id).toBe("tiny");
  });
});
