/**
 * 보관함: cubes the visitor keeps in this browser.
 *
 * Every change re-reads storage first, so two open tabs do not overwrite each
 * other's cubes. A shelf with unreadable data is copied under a second key
 * before it is written again, never silently replaced.
 */

import { designKey } from "../share/hash";
import { hostOf } from "../util/url";
import { validate, type AppState } from "./state";

export const SHELF_KEY = "cube-site.shelf.v1";
export const SHELF_BACKUP_KEY = "cube-site.shelf.v1.broken";
/** Most cubes a visitor can keep by hand. Automatic keeping ignores it so nothing is lost. */
export const SHELF_LIMIT = 40;
export const NAME_MAX_CHARS = 24;

export interface SavedCube {
  id: string;
  name: string;
  savedAt: number;
  state: AppState;
}

export type KeepResult =
  | { ok: true; cube: SavedCube; already: boolean }
  | { ok: false; reason: "full" | "storage" };

type ShelfStorage = Pick<Storage, "getItem" | "setItem">;

export class Shelf {
  private cubes: SavedCube[];
  private listeners = new Set<() => void>();

  constructor(private readonly storage: ShelfStorage | null) {
    this.cubes = this.read();
  }

  /** Newest first. */
  list(): readonly SavedCube[] { return this.cubes; }

  find(state: AppState): SavedCube | undefined {
    const key = designKey(state);
    return this.cubes.find((c) => designKey(c.state) === key);
  }

  /** Keeps a copy. A cube that is already on the shelf is not added twice. */
  keep(state: AppState, name: string, opts: { automatic?: boolean; now?: number } = {}): KeepResult {
    this.cubes = this.read();
    const existing = this.find(state);
    if (existing) return { ok: true, cube: existing, already: true };
    if (!opts.automatic && this.cubes.length >= SHELF_LIMIT) return { ok: false, reason: "full" };
    const now = opts.now ?? Date.now();
    const cube: SavedCube = {
      id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      name: cleanName(name) || defaultCubeName(state),
      savedAt: now,
      state
    };
    return this.write([cube, ...this.cubes])
      ? { ok: true, cube, already: false }
      : { ok: false, reason: "storage" };
  }

  rename(id: string, name: string): boolean {
    const clean = cleanName(name);
    if (!clean) return false;
    return this.write(this.read().map((c) => (c.id === id ? { ...c, name: clean } : c)));
  }

  /** Returns a function that puts the cube back where it was, or null if nothing was removed. */
  remove(id: string): (() => boolean) | null {
    const before = this.read();
    const index = before.findIndex((c) => c.id === id);
    if (index < 0 || !this.write(before.filter((c) => c.id !== id))) return null;
    const cube = before[index];
    return () => {
      const now = this.read();
      if (now.some((c) => c.id === id)) return true;
      return this.write([...now.slice(0, index), cube, ...now.slice(index)]);
    };
  }

  /** Call when another tab changed the shelf. */
  reload(): void {
    this.cubes = this.read();
    this.emit();
  }

  subscribe(l: () => void): void {
    this.listeners.add(l);
  }

  private write(next: SavedCube[]): boolean {
    try {
      if (!this.storage) return false;
      this.storage.setItem(SHELF_KEY, JSON.stringify({ version: 1, cubes: next }));
    } catch {
      return false; // quota or private mode; the caller tells the visitor
    }
    this.cubes = next;
    this.emit();
    return true;
  }

  private read(): SavedCube[] {
    let raw: string | null = null;
    try {
      raw = this.storage?.getItem(SHELF_KEY) ?? null;
      if (!raw) return [];
      const data = JSON.parse(raw) as { version?: unknown; cubes?: unknown };
      if (data?.version !== 1 || !Array.isArray(data.cubes)) throw new Error("unknown shelf format");
      const readable = data.cubes.filter(isSavedCube);
      // The next write drops the unreadable ones, so copy the shelf as it is now.
      if (readable.length < data.cubes.length) this.setAside(raw);
      return readable.map((c) => ({ ...c, state: validate(c.state) }));
    } catch {
      if (raw) this.setAside(raw);
      return [];
    }
  }

  private setAside(raw: string): void {
    try { this.storage?.setItem(SHELF_BACKUP_KEY, raw); } catch { /* nothing more can be done */ }
  }

  private emit(): void {
    for (const l of this.listeners) l();
  }
}

export function cleanName(name: string): string {
  return [...name.replace(/\s+/g, " ").trim()].slice(0, NAME_MAX_CHARS).join("").trim();
}

/** "내 큐브" text if the visitor engraved one, otherwise the host of the site. */
export function defaultCubeName(state: AppState): string {
  const engraved = state.faces.find((f) => f.imprint?.text.trim())?.imprint?.text;
  return cleanName(engraved ?? hostOf(state.targetUrl)) || "내 큐브";
}

function isSavedCube(v: unknown): v is SavedCube {
  const c = v as Partial<SavedCube> | null;
  return !!c && typeof c.id === "string" && typeof c.name === "string"
    && Number.isFinite(c.savedAt) && !!c.state && typeof c.state === "object";
}
