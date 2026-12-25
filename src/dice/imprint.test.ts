import { describe, expect, it } from "vitest";
import { defaultState, updateFace, type FaceImprint } from "../app/state";
import { hashToState, stateToHash } from "../share/hash";
import { imprintBox, moveImprint } from "./imprint";
import { canvasFont, IMPRINT_FONTS, imprintFont } from "./imprintFonts";

const im: FaceImprint = { text: "HELLO", color: "#0e1330", glow: 0, size: 64, fontFamily: IMPRINT_FONTS[0].value };
const half = (text: string): number => text.length * 0.5;

describe("dice/imprint", () => {
  it("says when a larger size no longer changes anything", () => {
    expect(imprintBox({ ...im, size: 32 }, half).full).toBe(false);
    const a = imprintBox({ ...im, size: 100 }, half);
    const b = imprintBox({ ...im, size: 120 }, half);
    expect(a.full).toBe(true);
    expect(b.size).toBe(a.size);
  });

  it("keeps moved text on the face and forgets the middle", () => {
    const low = moveImprint({ ...im, size: 32 }, 0.5, 2, half);
    const box = imprintBox(low, half);
    expect(low.u).toBeUndefined();
    expect(box.v + box.height / 2).toBeLessThanOrEqual(0.951);
    expect(moveImprint(low, 0.51, 0.49, half)).toEqual({ ...im, size: 32 });
  });

  it("carries the place through a link, and gives the old link for text in the middle", () => {
    const put = (imprint: FaceImprint) => updateFace(defaultState(), 2, (f) => ({ ...f, imprint }));
    expect(hashToState(stateToHash(put({ ...im, u: 0.3, v: 0.8 })))!.faces[2].imprint).toMatchObject({ u: 0.3, v: 0.8 });
    expect(hashToState(stateToHash(put({ ...im, u: 9, v: 0.8 })))!.faces[2].imprint!.u).toBe(1);
    expect(stateToHash(put({ ...im, u: undefined }))).toBe(stateToHash(put(im)));
    expect("u" in hashToState(stateToHash(put(im)))!.faces[2].imprint!).toBe(false);
  });
});

describe("dice/imprintFonts", () => {
  it("draws every stored lettering of earlier links with a font that ships with the app", () => {
    const old = [
      '"Pretendard Variable", "Apple SD Gothic Neo", system-ui, sans-serif',
      '"Apple SD Gothic Neo", system-ui, sans-serif',
      'ui-monospace, "SF Mono", Menlo, monospace',
      'ui-serif, "Apple SD Gothic Neo", Georgia, serif'
    ];
    expect(old.map((v) => imprintFont(v)?.id)).toEqual(["gothic", "gothic", "mono", "serif"]);
    expect(canvasFont(old[3], 40)).toContain('800 40px "Nanum Myeongjo"');
    expect(new Set(IMPRINT_FONTS.map((f) => f.family)).size).toBe(IMPRINT_FONTS.length);
    expect(canvasFont("Papyrus", 40)).toBe("800 40px Papyrus");
  });
});
