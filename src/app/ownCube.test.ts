import { describe, expect, it } from "vitest";
import { OwnCube } from "./ownCube";
import { Shelf } from "./shelf";
import { applyPreset, defaultState } from "./state";

const mine = applyPreset(defaultState(), "y2k");
const theirs = applyPreset(defaultState(), "pastel");
const another = applyPreset(defaultState(), "bento");

function setup(full: boolean) {
  const disk = { full, raw: null as string | null };
  const shelf = new Shelf({
    getItem: () => disk.raw,
    setItem: (_k, v) => { if (disk.full) throw new Error("quota"); disk.raw = v; }
  });
  return { disk, shelf, own: new OwnCube(shelf) };
}

describe("app/ownCube", () => {
  it("shelves the own cube, after which the received one may be saved", () => {
    const { shelf, own } = setup(false);
    expect(own.displace(mine)).toEqual({ cube: mine, kept: true });
    expect(shelf.find(mine)).toBeDefined();
    expect(own.maySave(theirs)).toBe(true);
  });

  it("has nothing to protect when no cube was displaced", () => {
    const { own } = setup(true);
    expect(own.displace(null)).toBeNull();
    expect(own.maySave(theirs)).toBe(true);
  });

  it("reports a full disk and blocks saving over the own cube", () => {
    const { own } = setup(true);
    expect(own.displace(mine)).toEqual({ cube: mine, kept: false });
    expect(own.maySave(theirs)).toBe(false);
    expect(own.maySave({ ...theirs, hue: 5 })).toBe(false);
  });

  it("saves again once the visitor returns to the own cube", () => {
    const { own } = setup(true);
    own.displace(mine);
    expect(own.maySave(mine)).toBe(true);
    expect(own.maySave({ ...mine, hue: 5 })).toBe(true);
  });

  it("shelves the own cube as soon as there is room", () => {
    const { disk, shelf, own } = setup(true);
    own.displace(mine);
    disk.full = false;
    expect(own.maySave(theirs)).toBe(true);
    expect(shelf.find(mine)).toBeDefined();
  });

  it("still protects the own cube when a second link arrives", () => {
    const { own } = setup(true);
    own.displace(mine);
    expect(own.displace(theirs)).toEqual({ cube: mine, kept: false });
    expect(own.maySave(another)).toBe(false);
  });
});
