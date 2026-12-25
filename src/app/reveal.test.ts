import { describe, expect, it, vi } from "vitest";
import { revealAfter } from "./reveal";
import { applyPreset, defaultState, updateFace, type AppState } from "./state";
import { ViewController } from "./viewController";

const base = defaultState();
const IMPRINT = { text: "Hi", color: "#0e1330", glow: 0, size: 64, fontFamily: "serif" };
const recolour = (s: AppState, face: 0 | 1 | 4): AppState => updateFace(s, face, (f) => ({ ...f, baseColor: "#123456" }));

describe("app/reveal", () => {
  it("shows the site when the site changes", () => {
    expect(revealAfter(base, { ...recolour(base, 1), targetUrl: "https://a.kr/" })).toEqual({ kind: "site" });
    expect(revealAfter(base, { ...base, liveFace: 0 })).toEqual({ kind: "site" });
  });
  it("shows the decoration first when another cube comes in with text under its site", () => {
    const made = { ...updateFace(base, 4, (f) => ({ ...f, imprint: IMPRINT })), targetUrl: "https://a.kr/" };
    expect(revealAfter(base, made)).toEqual({ kind: "face", face: 4, always: true });
    // A card carries its decoration on top, so nothing is hidden.
    expect(revealAfter(base, { ...made, liveMode: "card" })).toEqual({ kind: "site" });
    // Entering an address on the same cube is a wish to see that site.
    expect(revealAfter(made, { ...made, targetUrl: "https://b.kr/" })).toEqual({ kind: "site" });
  });
  it("shows the cube for a theme and the face for a face edit", () => {
    expect(revealAfter(base, applyPreset(base, "y2k"))).toEqual({ kind: "cube" });
    expect(revealAfter(base, { ...base, hue: 1 })).toEqual({ kind: "cube" });
    expect(revealAfter(base, recolour(base, 1))).toEqual({ kind: "face", face: 1, always: false });
    expect(revealAfter(base, { ...base, selectedFace: 0 })).toEqual({ kind: "face", face: 0, always: true });
    expect(revealAfter(base, { ...base })).toBeNull();
  });
});

describe("app/viewController", () => {
  const setup = (inView: boolean) => {
    const scene = { setView: vi.fn(), orbitBy: vi.fn(), isFaceInView: () => inView };
    return { scene, view: new ViewController(scene) };
  };
  it("moves the site aside for an edit on the face it covers, without turning the camera", () => {
    const { scene, view } = setup(true);
    view.reveal({ kind: "face", face: 4, always: false });
    expect(view.showingSite()).toBe(false);
    expect(scene.setView).not.toHaveBeenCalled();
  });
  it("turns to a face that is out of sight", () => {
    const { scene, view } = setup(false);
    view.reveal({ kind: "face", face: 5, always: false });
    expect(scene.setView).toHaveBeenCalledWith(5, undefined);
  });
  it("does not pull the camera away while the cube is already in view", () => {
    const { scene, view } = setup(true);
    view.showCube();
    scene.setView.mockClear();
    view.reveal({ kind: "cube" });
    expect(scene.setView).not.toHaveBeenCalled();
  });
});
