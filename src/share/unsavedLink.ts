/**
 * An edit made just before a reload. Browsers reload the address the page had
 * when the reload began, so the hash written on the way out is not used and the
 * page would come back one edit behind. The newer link waits in this tab's
 * session storage and replaces the old one when the same address opens again.
 */

const KEY = "cube-site.unsaved-link.v1";

export function rememberUnsavedLink(shown: string, newer: string): void {
  try { sessionStorage.setItem(KEY, JSON.stringify({ shown, newer })); } catch { /* private mode */ }
}

/** The page lived on (a tab switch, not a reload), so its address is already up to date. */
export function forgetUnsavedLink(): void {
  try { sessionStorage.removeItem(KEY); } catch { /* private mode */ }
}

export function restoreUnsavedLink(): void {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const saved = raw ? (JSON.parse(raw) as { shown?: unknown; newer?: unknown }) : null;
    if (typeof saved?.newer === "string" && saved.shown === location.hash) {
      history.replaceState(history.state, "", saved.newer);
    }
  } catch { /* private mode or damaged entry: open the address as it is */ }
}
