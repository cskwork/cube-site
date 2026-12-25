/**
 * Pointer and keyboard input on the cube: tap a face to decorate it, drag a
 * sticker or the text to move it, right-click to drop one, arrow keys to turn or nudge.
 */

import type { History } from "../app/history";
import type { StickerEditor } from "../app/stickerEditor";
import { NUDGE_STEP, stickerAt } from "../app/stickers";
import { updateFace, type FaceId, type Store } from "../app/state";
import { shownMode } from "../app/sites";
import type { ViewController } from "../app/viewController";
import { imprintBox, isOnImprint, moveImprint } from "../dice/imprint";
import type { FaceHit, SceneHandles } from "../dice/scene";
import { isOnSiteCard } from "../dice/siteCardBox";
import { on } from "../util/dom";
import { toast } from "./toast";
import { FACE_FULL_MESSAGE } from "./messages";

/** Pointer travel, in CSS pixels, that turns a tap into a drag. */
const TAP_SLOP = 6;

export interface CubeInputDeps {
  scene: SceneHandles;
  container: HTMLElement;
  store: Store;
  history: History;
  stickers: StickerEditor;
  view: ViewController;
  /** Opens the text controls; called when the text on the cube is tapped. */
  editText: () => void;
}

export interface CubeInput {
  /** True while a sticker or the text is held, so edits do not turn the camera under the finger. */
  holding(): boolean;
}

interface Press {
  pointerId: number;
  touch: boolean;
  x: number;
  y: number;
  moved: boolean;
  /** Set when the press started on a sticker or the text: the face it is on and where it was grabbed. */
  grab: { what: "sticker" | "text"; faceId: FaceId; du: number; dv: number } | null;
}

export function attachCubeInput({ scene, container, store, history, stickers, view, editText }: CubeInputDeps): CubeInput {
  const { canvas } = scene;
  let press: Press | null = null;

  // Capture phase on the container runs before OrbitControls' own listener on the canvas.
  on(container, "pointerdown", (ev) => {
    const e = ev as PointerEvent;
    if (e.target !== canvas || e.button !== 0) return;
    if (press && !e.isPrimary) { press.moved = true; return; } // a second finger: a pinch, never a tap
    scene.setOrbitEnabled(true);
    const hit = scene.pickFace(e.clientX, e.clientY);
    const sticker = hit && stickerAt(store.get().faces[hit.faceId], hit.u, hit.v);
    press = { pointerId: e.pointerId, touch: e.pointerType === "touch", x: e.clientX, y: e.clientY, moved: false, grab: null };
    if (!hit) return;
    const text = sticker ? undefined : textUnder(hit);
    const held = sticker ?? text;
    if (!held) return;
    press.grab = { what: sticker ? "sticker" : "text", faceId: hit.faceId, du: held.u - hit.u, dv: held.v - hit.v };
    scene.setOrbitEnabled(false);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    history.checkpoint();
    if (sticker) stickers.select(hit.faceId, sticker.id);
    else {
      stickers.deselect();
      if (store.get().selectedFace !== hit.faceId) store.update((s) => ({ ...s, selectedFace: hit.faceId }));
    }
  }, { capture: true });

  /** Middle of the text under the pointer, if there is any. */
  function textUnder(hit: FaceHit): { u: number; v: number } | undefined {
    const { imprint } = store.get().faces[hit.faceId];
    return imprint && isOnImprint(imprint, hit.u, hit.v) ? imprintBox(imprint) : undefined;
  }

  on(canvas, "pointermove", (ev) => {
    const e = ev as PointerEvent;
    if (!press) {
      const hit = e.pointerType === "mouse" ? scene.pickFace(e.clientX, e.clientY) : null;
      const over = hit && (stickerAt(store.get().faces[hit.faceId], hit.u, hit.v) || textUnder(hit));
      canvas.style.cursor = over ? "move" : hit && onCard(hit) ? "pointer" : hit ? "grab" : "";
      return;
    }
    if (e.pointerId !== press.pointerId) return;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP) press.moved = true;
    if (!press.grab || !press.moved) return;
    const hit = scene.pickFace(e.clientX, e.clientY);
    if (hit?.faceId !== press.grab.faceId) return; // off the edge: what is held waits there
    const u = hit.u + press.grab.du;
    const v = hit.v + press.grab.dv;
    if (press.grab.what === "sticker") stickers.patch({ u, v });
    else store.update((s) => updateFace(s, hit.faceId, (f) => (f.imprint ? { ...f, imprint: moveImprint(f.imprint, u, v) } : f)));
  });

  function release(ev: Event, cancelled: boolean): void {
    const e = ev as PointerEvent;
    if (!press || e.pointerId !== press.pointerId) return;
    const { grab, moved } = press;
    press = null;
    if (grab) {
      scene.setOrbitEnabled(true);
      history.checkpoint();
    }
    if (moved || cancelled) return;
    if (grab) {
      view.showFace(grab.faceId);
      if (grab.what === "text") editText();
    }
    else tap(e);
  }
  // On window, so a release outside the canvas can never leave the cube locked.
  on(window, "pointerup", (ev) => release(ev, false));
  on(window, "pointercancel", (ev) => release(ev, true));

  function onCard(hit: FaceHit): boolean {
    const s = store.get();
    return hit.faceId === s.liveFace && isOnSiteCard(s.faces[hit.faceId], hit.u, hit.v);
  }

  /** The painted card carries an open key: it brings the site forward, and a card already in front opens a tab. */
  function openSite(): void {
    if (shownMode(store.get()) === "card" && view.showingSite()) {
      window.open(store.get().targetUrl, "_blank", "noopener,noreferrer");
    } else view.showSite();
  }

  function tap(e: PointerEvent): void {
    const editing = stickers.current() !== undefined; // then a tap beside the sticker only puts it down
    stickers.deselect();
    const hit = scene.pickFace(e.clientX, e.clientY);
    if (!hit) return;
    if (onCard(hit) && !editing) { openSite(); return; }
    if (store.get().selectedFace !== hit.faceId) store.update((s) => ({ ...s, selectedFace: hit.faceId }));
    view.showFace(hit.faceId);
  }

  on(canvas, "contextmenu", (ev) => {
    const e = ev as MouseEvent;
    e.preventDefault();
    if (press?.touch) return; // a long press while turning the cube is not a request for a sticker
    press = null; // macOS Ctrl+click presses the main button first
    scene.setOrbitEnabled(true);
    const hit = scene.pickFace(e.clientX, e.clientY);
    if (hit && !stickers.add("✨", hit)) toast(FACE_FULL_MESSAGE, "warn");
  });

  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  canvas.setAttribute(
    "aria-label",
    "3D 사이트 큐브. 화살표 키로 돌리고, Home 키로 사이트를 봐요. 스티커를 고른 동안에는 화살표 키로 스티커를 옮겨요."
  );
  on(canvas, "keydown", (ev) => {
    const e = ev as KeyboardEvent;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const action = (stickers.current() ? stickerKeys : viewKeys)[e.key];
    if (!action) return;
    e.preventDefault();
    action();
  });

  const TURN = Math.PI / 6;
  const viewKeys: Record<string, () => void> = {
    ArrowLeft: () => view.turn(-TURN),
    ArrowRight: () => view.turn(TURN),
    ArrowUp: () => view.turn(0, -TURN),
    ArrowDown: () => view.turn(0, TURN),
    Home: () => view.showSite(),
    End: () => view.showCube()
  };
  const stickerKeys: Record<string, () => void> = {
    ArrowLeft: () => stickers.nudge(-NUDGE_STEP, 0),
    ArrowRight: () => stickers.nudge(NUDGE_STEP, 0),
    ArrowUp: () => stickers.nudge(0, -NUDGE_STEP),
    ArrowDown: () => stickers.nudge(0, NUDGE_STEP),
    "+": () => stickers.scaleBy(1.1),
    "=": () => stickers.scaleBy(1.1),
    "-": () => stickers.scaleBy(1 / 1.1),
    Delete: () => stickers.remove(),
    Backspace: () => stickers.remove(),
    Escape: () => stickers.deselect()
  };

  return { holding: () => press?.grab != null };
}
