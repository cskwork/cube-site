/**
 * After an edit, what must the visitor see? The live site covers one face, so
 * without this rule a new sticker or theme changes something out of sight.
 */

import { siteHidesDecoration } from "./sites";
import type { AppState, FaceId } from "./state";

export type Reveal =
  /** Turn back to the live site. */
  | { kind: "site" }
  /** Turn to a face. `always` is a direct request; otherwise only when the face is out of sight. */
  | { kind: "face"; face: FaceId; always: boolean }
  /** Show the whole cube if the site is covering it. */
  | { kind: "cube" }
  | null;

const THEME_FIELDS = ["preset", "hue", "glow", "radius", "accent"] as const;

export function revealAfter(prev: AppState, next: AppState): Reveal {
  const changed = next.faces.flatMap((f, i) => (f !== prev.faces[i] ? [i as FaceId] : []));
  if (prev.targetUrl !== next.targetUrl || prev.liveMode !== next.liveMode || prev.liveFace !== next.liveFace) {
    // Another cube came in (shelf, link, undo): its decoration first, as whoever made it saw it.
    if (changed.length && siteHidesDecoration(next)) return { kind: "face", face: next.liveFace, always: true };
    return { kind: "site" };
  }
  if (changed.length > 1 || THEME_FIELDS.some((k) => prev[k] !== next[k])) return { kind: "cube" };
  if (prev.selectedFace !== next.selectedFace) return { kind: "face", face: next.selectedFace, always: true };
  if (changed.length === 1) return { kind: "face", face: changed[0], always: false };
  return null;
}
