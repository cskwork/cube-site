/** Small still picture of any saved cube, drawn from the same painted faces as the real one. */

import type { AppState, FaceId } from "../app/state";
import { FACE_SIZE, paintFace } from "../dice/facePainter";
import { loadImprintFonts } from "../dice/imprintFonts";

/** For a site on a side face: that face, and the one to its left as the cube is shown on the stage. */
const LEFT_OF: Partial<Record<FaceId, FaceId>> = { 4: 1, 1: 5, 5: 0, 0: 4 };

const WIDTH = 240;
const HEIGHT = 200;
const FRONT = 138;
const DEPTH_X = 34;
const DEPTH_Y = 32;

let scratch: CanvasRenderingContext2D | null = null;

export function drawCubeThumb(s: AppState): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = WIDTH;
  out.height = HEIGHT;
  drawOn(out, s);
  void loadImprintFonts(s).then((arrived) => { if (arrived) drawOn(out, s); });
  return out;
}

function drawOn(out: HTMLCanvasElement, s: AppState): void {
  const ctx = out.getContext("2d");
  scratch ??= makeScratch();
  if (!ctx || !scratch) return;
  ctx.resetTransform();
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  const front: FaceId = LEFT_OF[s.liveFace] === undefined ? 4 : s.liveFace;
  const x = (WIDTH - FRONT + DEPTH_X) / 2;
  const y = (HEIGHT - FRONT + DEPTH_Y) / 2;
  const k = 1 / FACE_SIZE;
  const draw = (face: FaceId, shade: number, ...m: [number, number, number, number, number, number]): void => {
    paintFace(scratch!, s, face);
    ctx.setTransform(...m);
    ctx.drawImage(scratch!.canvas, 0, 0);
    ctx.fillStyle = `rgba(14, 19, 48, ${shade})`;
    ctx.fillRect(0, 0, FACE_SIZE, FACE_SIZE);
  };
  draw(LEFT_OF[front] ?? 1, 0.12, DEPTH_X * k, DEPTH_Y * k, 0, FRONT * k, x - DEPTH_X, y - DEPTH_Y);
  draw(2, 0, FRONT * k, 0, DEPTH_X * k, DEPTH_Y * k, x - DEPTH_X, y - DEPTH_Y);
  draw(front, 0, FRONT * k, 0, 0, FRONT * k, x, y);
}

function makeScratch(): CanvasRenderingContext2D | null {
  const c = document.createElement("canvas");
  c.width = FACE_SIZE;
  c.height = FACE_SIZE;
  return c.getContext("2d");
}
