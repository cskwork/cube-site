import { describe, expect, it } from "vitest";
import { scatterSticker } from "../app/stickers";
import { hashToState } from "../share/hash";
import { OLD_LINK } from "../share/oldLink.fixture";
import { defaultState, type FaceImprint, type FaceState } from "../app/state";
import { imprintBox } from "./imprint";
import { isOnSiteCard, isPlate, siteCardBox, wordsOnFace } from "./siteCardBox";

const face = (over: Partial<FaceImprint> | null): FaceState => ({
  ...defaultState().faces[4],
  imprint: over ? { text: "안녕", color: "#fff", glow: 0, size: 64, fontFamily: "serif", ...over } : undefined
});

describe("dice/siteCardBox", () => {
  it("uses the whole card on a face without text, whatever stickers it has", () => {
    expect(isPlate(siteCardBox(face(null)))).toBe(false);
    expect(isOnSiteCard(face(null), 0.5, 0.5)).toBe(true);
  });

  it("never lies under text: from any place, any size and in links made earlier", () => {
    const old = hashToState(OLD_LINK)!.faces[1];
    const faces = [old];
    for (const size of [8, 64, 120, 200]) for (const v of [undefined, 0.1, 0.35, 0.65, 0.9]) faces.push(face({ text: "큐", size, v }));
    for (const f of faces) {
      const card = siteCardBox(f);
      const text = imprintBox(f.imprint!);
      const ink = text.height * 0.42;
      expect(isPlate(card)).toBe(true);
      expect(card.y >= text.v + ink || card.y + card.h <= text.v - ink, JSON.stringify([f.imprint, card])).toBe(true);
      expect(card.y).toBeGreaterThan(0.05);
      expect(card.y + card.h).toBeLessThan(0.95);
    }
  });

  it("puts a new sticker beside the text and the name of the site", () => {
    for (const f of [face(null), face({}), face({ v: 0.25 })]) {
      const words = wordsOnFace(f, true);
      let covered = 0;
      for (let i = 0; i < 200; i++) {
        const st = scatterSticker("🍓", words);
        const reach = 0.09 * st.scale;
        if (words.some((b) => st.u + reach > b.x && st.u - reach < b.x + b.w && st.v + reach > b.y && st.v - reach < b.y + b.h)) covered++;
      }
      expect(covered).toBeLessThan(20);
    }
  });
});
