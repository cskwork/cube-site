import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyPreset, defaultState, updateFace, type AppState, type FaceId } from "../app/state";
import { paintFace } from "./facePainter";

/** Everything written on a face, in order. */
function words(s: AppState, face: FaceId): string[] {
  const out: string[] = [];
  const gradient = { addColorStop: () => {} };
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (own, k: string) => own[k] ?? ((...args: unknown[]) => {
      if (k === "fillText") out.push(String(args[0]));
      return k.startsWith("create") ? gradient : k === "measureText" ? { width: 10 } : undefined;
    })
  });
  paintFace(ctx as unknown as CanvasRenderingContext2D, s, face);
  return out;
}

const melon: AppState = { ...defaultState(), targetUrl: "https://www.melon.com/" };
const sticker = { id: "a", glyph: "🍓", u: 0.5, v: 0.4, scale: 1, rotation: 0 };

describe("dice/facePainter", () => {
  beforeEach(() => { vi.stubGlobal("Path2D", class { addPath() {} moveTo() {} arc() {} roundRect() {} }); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("names an open site on its face, also after a theme and under stickers", () => {
    for (const s of [melon, applyPreset(melon, "pastel")]) expect(words(s, 4)).toEqual(["열기", "멜론", "melon.com"]);
    const decorated = updateFace(melon, 4, (f) => ({ ...f, stickers: [sticker] }));
    expect(words(decorated, 4)).toEqual(["열기", "멜론", "melon.com", "🍓"]);
    expect(words(decorated, 0)).toEqual([]);
  });

  it("keeps the arrow on the card of a site that only opens in a new tab", () => {
    expect(words({ ...melon, targetUrl: "https://www.youtube.com/" }, 4)).toEqual(["유튜브", "youtube.com"]);
  });
});
