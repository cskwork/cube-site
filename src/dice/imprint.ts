/** Where the text of a face sits: its size, its box, and moving it without leaving the face. */

import { clamp, type FaceImprint } from "../app/state";
import { canvasFont } from "./imprintFonts";

/** Widest a text may be, and the room kept to the edge, as fractions of the face. */
const MAX_WIDTH = 0.86;
const MARGIN = 0.05;
/** Close enough to the middle to mean the middle. */
const SNAP = 0.02;
/** A size of 256 would be as tall as the face. */
const SIZE_UNIT = 1 / 256;

/** All lengths are fractions of the face. */
export interface ImprintBox {
  u: number;
  v: number;
  width: number;
  height: number;
  size: number;
  /** The text already takes the whole width, so a larger size changes nothing. */
  full: boolean;
}

type Measure = (text: string, fontFamily: string) => number;

let ctx: CanvasRenderingContext2D | null | undefined;
/** Width of the text at a size of one face, measured with the lettering it is painted in. */
const measureText: Measure = (text, fontFamily) => {
  ctx ??= document.createElement("canvas").getContext("2d");
  if (!ctx) return text.length * 0.6;
  ctx.font = canvasFont(fontFamily, 100);
  return ctx.measureText(text).width / 100;
};

export function imprintBox(im: FaceImprint, measure: Measure = measureText): ImprintBox {
  const wanted = im.size * SIZE_UNIT;
  const unit = measure(im.text, im.fontFamily);
  const full = wanted * unit > MAX_WIDTH;
  const size = full ? MAX_WIDTH / unit : wanted;
  const width = size * unit;
  const keep = (at: number, length: number): number => {
    const half = Math.min(0.5, length / 2 + MARGIN);
    return clamp(at, [half, 1 - half]);
  };
  return { u: keep(im.u ?? 0.5, width), v: keep(im.v ?? 0.5, size), width, height: size, size, full };
}

export function isOnImprint(im: FaceImprint | undefined, u: number, v: number): boolean {
  if (!im) return false;
  const box = imprintBox(im);
  return Math.abs(u - box.u) <= box.width / 2 && Math.abs(v - box.v) <= Math.max(box.height, 0.11) / 2;
}

/** Moves the middle of the text. The middle of the face is not stored, as in links made before text could move. */
export function moveImprint(im: FaceImprint, u: number, v: number, measure?: Measure): FaceImprint {
  const { u: _u, v: _v, ...rest } = im;
  const box = imprintBox({ ...rest, u, v }, measure);
  const next: FaceImprint = { ...rest };
  if (Math.abs(box.u - 0.5) > SNAP) next.u = box.u;
  if (Math.abs(box.v - 0.5) > SNAP) next.v = box.v;
  return next;
}
