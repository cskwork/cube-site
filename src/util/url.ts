/** Accepts "example.com" or a full URL; returns a normalized http(s) URL or null. */
export function normalizeUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname.includes(".") && u.hostname !== "localhost") return null;
    return u.toString();
  } catch {
    return null;
  }
}

/**
 * The address as a person reads it: Korean paths instead of percent codes.
 * Falls back to the original when decoding would change where it points.
 */
export function readableUrl(url: string): string {
  try {
    const decoded = decodeURI(url);
    return new URL(decoded).href === new URL(url).href ? decoded : url;
  } catch {
    return url;
  }
}

/** The bare host for display; the input itself when it is not a URL. */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "") || url;
  } catch {
    return url;
  }
}
