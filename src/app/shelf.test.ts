import { describe, expect, it } from "vitest";
import { NAME_MAX_CHARS, Shelf, SHELF_BACKUP_KEY, SHELF_KEY, SHELF_LIMIT } from "./shelf";
import { defaultState, type AppState } from "./state";

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); }
  };
}
const withHue = (hue: number): AppState => ({ ...defaultState(), hue });

describe("app/shelf", () => {
  it("keeps cubes across reloads, newest first, and not the same design twice", () => {
    const store = memory();
    const shelf = new Shelf(store);
    shelf.keep(withHue(1), "하나");
    shelf.keep(withHue(2), "  둘  ");
    const again = shelf.keep({ ...withHue(1), selectedFace: 2 }, "또");
    expect(again).toMatchObject({ ok: true, already: true });
    expect(new Shelf(store).list().map((c) => c.name)).toEqual(["둘", "하나"]);
  });

  it("names a cube after its text or its site, and cuts long names without splitting emoji", () => {
    const shelf = new Shelf(memory());
    const s = defaultState();
    s.targetUrl = "https://www.naver.com/x";
    expect(shelf.keep(s, " ")).toMatchObject({ cube: { name: "naver.com" } });
    const long = shelf.keep(withHue(9), "🐰".repeat(40));
    expect(long.ok && [...long.cube.name]).toHaveLength(NAME_MAX_CHARS);
  });

  it("puts a removed cube back in its place", () => {
    const shelf = new Shelf(memory());
    [1, 2, 3].forEach((h) => shelf.keep(withHue(h), `c${h}`));
    const restore = shelf.remove(shelf.list()[1].id)!;
    expect(shelf.list().map((c) => c.name)).toEqual(["c3", "c1"]);
    expect(restore()).toBe(true);
    expect(restore()).toBe(true); // a second press does not add a copy
    expect(shelf.list().map((c) => c.name)).toEqual(["c3", "c2", "c1"]);
  });

  it("does not overwrite what another tab added", () => {
    const store = memory();
    const a = new Shelf(store);
    const b = new Shelf(store);
    a.keep(withHue(1), "a");
    b.keep(withHue(2), "b");
    expect(new Shelf(store).list().map((c) => c.name)).toEqual(["b", "a"]);
  });

  it("refuses by hand when full, but still keeps a cube automatically", () => {
    const shelf = new Shelf(memory());
    for (let i = 0; i < SHELF_LIMIT; i++) shelf.keep(withHue(i), "x");
    expect(shelf.keep(withHue(300), "x")).toEqual({ ok: false, reason: "full" });
    expect(shelf.keep(withHue(300), "x", { automatic: true }).ok).toBe(true);
  });

  it("reports a failed write and changes nothing", () => {
    const store = memory();
    const shelf = new Shelf({ ...store, setItem: () => { throw new Error("quota"); } });
    expect(shelf.keep(withHue(1), "x")).toEqual({ ok: false, reason: "storage" });
    expect(shelf.list()).toHaveLength(0);
    expect(new Shelf(null).keep(withHue(1), "x").ok).toBe(false);
  });

  it("sets damaged data aside instead of replacing it", () => {
    const store = memory({ [SHELF_KEY]: "{not json" });
    const shelf = new Shelf(store);
    expect(shelf.list()).toHaveLength(0);
    shelf.keep(withHue(1), "x");
    expect(store.data.get(SHELF_BACKUP_KEY)).toBe("{not json");
  });

  it("backs up a shelf that is only partly readable before a write drops the rest", () => {
    const store = memory();
    new Shelf(store).keep(withHue(1), "좋은 큐브");
    const data = JSON.parse(store.data.get(SHELF_KEY)!);
    data.cubes.push({ ...data.cubes[0], id: "bad", savedAt: null });
    const raw = JSON.stringify(data);
    store.data.set(SHELF_KEY, raw);
    const shelf = new Shelf(store);
    expect(shelf.rename(shelf.list()[0].id, "새 이름")).toBe(true);
    expect(store.data.get(SHELF_BACKUP_KEY)).toBe(raw);
  });
});
