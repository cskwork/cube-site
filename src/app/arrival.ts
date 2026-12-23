/**
 * What happens when the app opens a link: which cube is shown, and whether the
 * visitor's own cube has to be kept safe first. Pure decision, no storage.
 */

import { designKey } from "../share/hash";
import { defaultState, type AppState } from "./state";

export interface Arrival {
  /** The cube to show. */
  state: AppState;
  /** True when a link brought a cube that is not the one already in this browser. */
  received: boolean;
  /** The visitor's own decorated cube that the link would replace, if any. */
  displaced: AppState | null;
}

export function resolveArrival(linked: AppState | null, own: AppState | null): Arrival {
  if (!linked) return { state: own && !isUntouched(own) ? own : defaultState(), received: false, displaced: null };
  if (own && designKey(own) === designKey(linked)) return { state: own, received: false, displaced: null };
  return { state: linked, received: true, displaced: own && !isUntouched(own) ? own : null };
}

/** The default site of earlier versions; a cube that shows only this was never worked on. */
const OLD_DEFAULT_SITES = ["https://example.com", "https://example.com/"];

/** A cube nobody has decorated yet. */
export function isUntouched(s: AppState): boolean {
  const fresh = defaultState();
  const site = OLD_DEFAULT_SITES.includes(s.targetUrl) ? fresh.targetUrl : s.targetUrl;
  return designKey({ ...s, targetUrl: site }) === designKey(fresh);
}
