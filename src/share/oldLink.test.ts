import { describe, expect, it } from "vitest";
import { validate, type AppState } from "../app/state";
import { designKey, hashToState } from "./hash";
import { OLD_LINK, OLD_STORAGE } from "./oldLink.fixture";

describe("cubes made before this version", () => {
  it("opens a published share link with every decoration", () => {
    const s = hashToState(OLD_LINK)!;
    expect(s.preset).toBe("pastel");
    expect(s.targetUrl).toBe("https://example.com");
    expect(s.faces[1].stickers.map((st) => st.glyph)).toEqual(["🐰", "🍓"]);
    expect(s.faces[1].imprint?.text).toBe("스무 글자까지 새길 수 있는 문구예요");
  });

  it("reads the stored cube unchanged and sees it as the same design as its link", () => {
    const raw = JSON.parse(OLD_STORAGE) as AppState;
    const s = validate(raw);
    expect(JSON.parse(JSON.stringify(s))).toEqual(raw);
    expect(designKey(s)).toBe(designKey(hashToState(OLD_LINK)!));
  });
});
