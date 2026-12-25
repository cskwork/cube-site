/**
 * Where the card of the site sits on its face. Text on the same face stays
 * readable: the card then shrinks to a plate in the free space above or below it.
 */

import { clamp, type FaceState } from "../app/state";
import { imprintBox } from "./imprint";

/** All lengths are fractions of the face. */
export interface Box { x: number; y: number; w: number; h: number }

const CARD: Box = { x: 0.12, y: 0.17, w: 0.76, h: 0.66 };
/** Share of the full card that is picture; name and address are below it. */
export const PICTURE_SHARE = 0.56;
const PLATE = { x: 0.1, w: 0.8, height: [0.1, 0.19], edge: 0.06, gap: 0.02 } as const;
/** Letters fill about this much of their line. */
const INK_SHARE = 0.9;

export const isPlate = (box: Box): boolean => box !== CARD;

export function siteCardBox({ imprint }: Pick<FaceState, "imprint">): Box {
  if (!imprint?.text) return CARD;
  const { x, w, edge, gap, height } = PLATE;
  const text = imprintBox(imprint);
  const half = (text.height * INK_SHARE) / 2 + gap;
  const above = text.v - half - edge;
  const below = 1 - edge - (text.v + half);
  const atTop = below < height[1] && above > below;
  const h = clamp(atTop ? above : below, height);
  return { x, y: atTop ? edge : 1 - edge - h, w, h };
}

export function isOnSiteCard(face: FaceState, u: number, v: number): boolean {
  const { x, y, w, h } = siteCardBox(face);
  return u >= x && u <= x + w && v >= y && v <= y + h;
}

/** What a new sticker must not land on: the text, and the name of the site. */
export function wordsOnFace(face: FaceState, live: boolean): Box[] {
  const boxes: Box[] = [];
  if (face.imprint) {
    const { u, v, width, height } = imprintBox(face.imprint);
    boxes.push({ x: u - width / 2, y: v - height / 2, w: width, h: height });
  }
  if (live) {
    const card = siteCardBox(face);
    const picture = isPlate(card) ? 0 : card.h * PICTURE_SHARE;
    boxes.push({ ...card, y: card.y + picture, h: card.h - picture });
  }
  return boxes;
}
