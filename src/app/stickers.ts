/**
 * Sticker rules: where a new sticker lands, how one is moved, scaled, rotated,
 * copied, raised and removed, and which one is under a point on the face.
 * Pure functions over FaceState; no DOM, no WebGL.
 */

import { clamp, LIMITS, type FaceState, type FaceSticker } from "./state";

/** Side of a sticker at scale 1, as a fraction of the face. The painter uses the same number. */
export const STICKER_UNIT = 0.18;
/** Most stickers the editor adds to one face. Older links may carry more and still open. */
export const STICKERS_PER_FACE = 30;
/** One step of the nudge keys, as a fraction of the face. */
export const NUDGE_STEP = 0.03;

const POSITION = [0.03, 0.97] as const;

export function newStickerId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Tries before a new sticker may cover words after all. */
const PLACE_TRIES = 40;

/**
 * A sticker near the middle of the face, slightly turned so a handful looks
 * hand-placed. It looks further out when words are in the way.
 */
export function scatterSticker(
  glyph: string,
  words: readonly { x: number; y: number; w: number; h: number }[] = [],
  random: () => number = Math.random
): FaceSticker {
  const scale = 0.9 + random() * 0.5;
  const reach = (STICKER_UNIT * scale) / 2;
  let u = 0.5;
  let v = 0.5;
  for (let i = 0; i < PLACE_TRIES; i++) {
    const spread = 0.4 + (i / PLACE_TRIES) * 0.4;
    u = 0.5 + (random() - 0.5) * spread;
    v = 0.5 + (random() - 0.5) * spread;
    if (!words.some((b) => u + reach > b.x && u - reach < b.x + b.w && v + reach > b.y && v - reach < b.y + b.h)) break;
  }
  return { id: newStickerId(), glyph, u, v, scale, rotation: Math.round((random() - 0.5) * 24) };
}

export function isFaceFull(face: FaceState): boolean {
  return face.stickers.length >= STICKERS_PER_FACE;
}

export function addSticker(face: FaceState, sticker: FaceSticker): FaceState {
  return isFaceFull(face) ? face : { ...face, stickers: [...face.stickers, sticker] };
}

export type StickerPatch = Partial<Pick<FaceSticker, "u" | "v" | "scale" | "rotation">>;

export function patchSticker(face: FaceState, id: string, patch: StickerPatch): FaceState {
  return mapSticker(face, id, (st) => {
    const next = { ...st, ...patch };
    return {
      ...next,
      u: clamp(next.u, POSITION),
      v: clamp(next.v, POSITION),
      scale: clamp(next.scale, LIMITS.stickerScale)
    };
  });
}

export function nudgeSticker(face: FaceState, id: string, du: number, dv: number): FaceState {
  const st = findSticker(face, id);
  return st ? patchSticker(face, id, { u: st.u + du, v: st.v + dv }) : face;
}

export function removeSticker(face: FaceState, id: string): FaceState {
  const stickers = face.stickers.filter((st) => st.id !== id);
  return stickers.length === face.stickers.length ? face : { ...face, stickers };
}

/** Adds a copy beside the original; returns the copy's id so it can be selected. */
export function duplicateSticker(face: FaceState, id: string): { face: FaceState; id: string } | null {
  const st = findSticker(face, id);
  if (!st || isFaceFull(face)) return null;
  const copy = { ...st, id: newStickerId() };
  // Step toward the middle on each axis so a copy near an edge never lands exactly on the original.
  const added = addSticker(face, copy);
  return {
    id: copy.id,
    face: patchSticker(added, copy.id, {
      u: st.u + (st.u > 0.5 ? -0.09 : 0.09),
      v: st.v + (st.v > 0.5 ? -0.09 : 0.09)
    })
  };
}

/** Later stickers paint on top, so "raise" means moving to the end of the list. */
export function raiseSticker(face: FaceState, id: string): FaceState {
  const st = findSticker(face, id);
  if (!st || face.stickers.at(-1) === st) return face;
  return { ...face, stickers: [...face.stickers.filter((x) => x !== st), st] };
}

export function findSticker(face: FaceState, id: string | null): FaceSticker | undefined {
  return id === null ? undefined : face.stickers.find((st) => st.id === id);
}

/** Topmost sticker under a face point. Small stickers keep a finger-sized target. */
export function stickerAt(face: FaceState, u: number, v: number): FaceSticker | undefined {
  return [...face.stickers].reverse().find((st) => {
    const reach = Math.max(0.055, (STICKER_UNIT * st.scale) / 2);
    return Math.hypot(st.u - u, st.v - v) <= reach;
  });
}

function mapSticker(face: FaceState, id: string, edit: (st: FaceSticker) => FaceSticker): FaceState {
  if (!findSticker(face, id)) return face;
  return { ...face, stickers: face.stickers.map((st) => (st.id === id ? edit(st) : st)) };
}
