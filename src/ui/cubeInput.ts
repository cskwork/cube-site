/**
 * Pointer and keyboard input on the cube: tap a face to decorate it, drag a
 * sticker to move it, right-click to drop one, arrow keys to turn or nudge.
 */

import type { History } from "../app/history";
import type { StickerEditor } from "../app/stickerEditor";
import { NUDGE_STEP, stickerAt } from "../app/stickers";
import type { FaceId, Store } from "../app/state";
import type { ViewController } from "../app/viewController";
import { isOnSiteCard } from "../dice/facePainter";
import type { FaceHit, SceneHandles } from "../dice/scene";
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
}

export interface CubeInput {
  /** True while a sticker is held, so edits do not turn the camera under the finger. */
  holdingSticker(): boolean;
}

interface Press {
  pointerId: number;
  touch: boolean;
  x: number;
  y: number;
  moved: boolean;
  /** Set when the press started on a sticker: the face it is on and where it was grabbed. */
  grab: { faceId: FaceId; du: number; dv: number } | null;
}

export function attachCubeInput({ scene, container, store, history, stickers, view }: CubeInputDeps): CubeInput {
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
    if (!hit || !sticker) return;
    press.grab = { faceId: hit.faceId, du: sticker.u - hit.u, dv: sticker.v - hit.v };
    scene.setOrbitEnabled(false);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    history.checkpoint();
    stickers.select(hit.faceId, sticker.id);
  }, { capture: true });

  on(canvas, "pointermove", (ev) => {
    const e = ev as PointerEvent;
    if (!press) {
      const hit = e.pointerType === "mouse" ? scene.pickFace(e.clientX, e.clientY) : null;
      const over = hit && stickerAt(store.get().faces[hit.faceId], hit.u, hit.v);
      canvas.style.cursor = over ? "move" : hit && opensSite(hit) ? "pointer" : hit ? "grab" : "";
      return;
    }
    if (e.pointerId !== press.pointerId) return;
    if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP) press.moved = true;
    if (!press.grab || !press.moved) return;
    const hit = scene.pickFace(e.clientX, e.clientY);
    if (hit?.faceId !== press.grab.faceId) return; // off the edge: the sticker waits there
    stickers.patch({ u: hit.u + press.grab.du, v: hit.v + press.grab.dv });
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
    if (grab) view.showFace(grab.faceId);
    else tap(e);
  }
  // On window, so a release outside the canvas can never leave the cube locked.
  on(window, "pointerup", (ev) => release(ev, false));
  on(window, "pointercancel", (ev) => release(ev, true));

  /** The painted card stands in for the site and says 입장, so it opens the site. */
  function opensSite(hit: FaceHit): boolean {
    const s = store.get();
    return s.liveMode === "card" && view.showingSite() && hit.faceId === s.liveFace && isOnSiteCard(hit.u, hit.v);
  }

  function tap(e: PointerEvent): void {
    stickers.deselect();
    const hit = scene.pickFace(e.clientX, e.clientY);
    if (!hit) return;
    if (opensSite(hit)) {
      window.open(store.get().targetUrl, "_blank", "noopener,noreferrer");
      return;
    }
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

  return { holdingSticker: () => press?.grab != null };
}
