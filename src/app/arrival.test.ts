import { describe, expect, it } from "vitest";
import { hashToState, stateToHash } from "../share/hash";
import { isUntouched, resolveArrival } from "./arrival";
import { applyPreset, defaultState } from "./state";

const mine = applyPreset(defaultState(), "y2k");
const theirs = applyPreset(defaultState(), "bento");

describe("app/arrival", () => {
  it("keeps the visitor's own cube safe when a link brings another", () => {
    expect(resolveArrival(theirs, mine)).toEqual({ state: theirs, received: true, displaced: mine });
  });

  it("recognises the visitor's own link after a reload", () => {
    const own = { ...mine, glow: 0.123456789 }; // the link rounds, storage does not
    const link = hashToState(stateToHash(own));
    expect(resolveArrival(link, own)).toEqual({ state: own, received: false, displaced: null });
  });

  it("does not file away a cube nobody touched", () => {
    expect(resolveArrival(theirs, defaultState()).displaced).toBeNull();
    expect(resolveArrival(theirs, null)).toEqual({ state: theirs, received: true, displaced: null });
  });

  it("starts fresh from the old default page, but keeps any real work", () => {
    const old = { ...defaultState(), targetUrl: "https://example.com" };
    expect(isUntouched(old)).toBe(true);
    expect(resolveArrival(null, old).state).toEqual(defaultState());
    expect(resolveArrival(null, mine).state).toBe(mine);
  });
});
