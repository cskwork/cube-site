import { describe, expect, it } from "vitest";
import { stateToHash } from "../share/hash";
import { isReceivedCube, readTrail, startsNewEntry, trailEntry } from "./linkTrail";
import { defaultState } from "./state";

const received = { ...defaultState(), hue: 7 };
const trail = { received: stateToHash(received), own: null };

describe("app/linkTrail", () => {
  it("survives in a history entry and rejects anything unreadable", () => {
    expect(readTrail(structuredClone(trailEntry(trail)))).toEqual(trail);
    expect(readTrail(null)).toBeNull();
    expect(readTrail({ cubeTrail: { received: "#cube=broken" } })).toBeNull();
    expect(readTrail({ cubeTrail: { ...trail, own: "#cube=broken" } })).toEqual(trail);
  });

  it("starts one new history entry at the first change to a received cube", () => {
    const mine = { ...received, hue: 8 };
    expect(startsNewEntry(trail, trail.received, mine)).toBe(true);
    expect(startsNewEntry(trail, stateToHash(mine), { ...mine, hue: 9 })).toBe(false);
    expect(startsNewEntry(null, trail.received, mine)).toBe(false);
  });

  it("does not count choosing a face as a change", () => {
    const looked = { ...received, selectedFace: 0 as const };
    expect(isReceivedCube(trail, looked)).toBe(true);
    expect(startsNewEntry(trail, trail.received, looked)).toBe(false);
  });
});
