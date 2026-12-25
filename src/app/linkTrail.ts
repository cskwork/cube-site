/**
 * A received cube stays within reach while the visitor makes something of their
 * own. The link it came by, and the own cube to return to, travel in the
 * browser's history entry, so they survive a reload and the back key works.
 */

import { designKey, hashToState } from "../share/hash";
import type { AppState } from "./state";

export interface LinkTrail {
  /** Hash of the link as it arrived. */
  received: string;
  /** Hash of the visitor's cube to go back to, if there is one. */
  own: string | null;
}

export function readTrail(entry: unknown): LinkTrail | null {
  const t = (entry as { cubeTrail?: Partial<LinkTrail> } | null)?.cubeTrail;
  if (typeof t?.received !== "string" || !hashToState(t.received)) return null;
  return { received: t.received, own: typeof t.own === "string" && hashToState(t.own) ? t.own : null };
}

export function trailEntry(trail: LinkTrail | null): { cubeTrail: LinkTrail } | null {
  return trail && { cubeTrail: trail };
}

export function isReceivedCube(trail: LinkTrail, cube: AppState | null): boolean {
  const received = hashToState(trail.received);
  return received !== null && cube !== null && designKey(received) === designKey(cube);
}

/** The first change to a received cube gets its own history entry, so "back" shows the received one again. */
export function startsNewEntry(trail: LinkTrail | null, shownHash: string, cube: AppState): boolean {
  return trail !== null && isReceivedCube(trail, hashToState(shownHash)) && !isReceivedCube(trail, cube);
}
