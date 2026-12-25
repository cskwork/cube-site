import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultState, Store } from "../app/state";
import { SLOW_SITE_MS, watchSiteLoading } from "./siteLoading";
import { StageNote } from "./stageNote";

const OFFLINE = "인터넷에 연결되어 있지 않아요.";
const BLANK = "하얗거나 회색 화면만 보이나요?";
const SLOW = "사이트가 아직 열리지 않았어요.";

function setup() {
  const store = new Store({ ...defaultState(), targetUrl: "https://unlisted.example/" });
  // Never attached to the page: the test decides when a load finishes.
  const iframe = document.createElement("iframe");
  const viewfinder = document.createElement("div");
  const note = new StageNote(viewfinder.appendChild(document.createElement("div")));
  const siteEntered = watchSiteLoading({ store, iframe, viewfinder, note });
  const load = (): void => { iframe.dispatchEvent(new Event("load")); };
  load(); // the first site has opened
  return {
    store, note, siteEntered, load,
    text: () => viewfinder.querySelector(".note strong")?.textContent ?? null,
    loading: () => viewfinder.hasAttribute("data-loading")
  };
}

function setOnline(online: boolean): void {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
}

describe("ui/siteLoading", () => {
  beforeEach(() => { vi.useFakeTimers(); setOnline(true); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); document.body.replaceChildren(); });

  it("drops the offline note when the same address is entered again online", () => {
    const { siteEntered, load, text, loading } = setup();
    setOnline(false);
    siteEntered();
    load();
    expect(text()).toBe(OFFLINE);
    setOnline(true);
    siteEntered();
    expect(text()).toBeNull();
    expect(loading()).toBe(true);
    load();
    expect(text()).toBe(BLANK);
  });

  it("replaces the blocked-site note with the offline one on the same address", () => {
    const { siteEntered, load, text } = setup();
    siteEntered();
    load();
    expect(text()).toBe(BLANK);
    setOnline(false);
    siteEntered();
    load();
    expect(text()).toBe(OFFLINE);
  });

  it("lets site help replace the first-visit tip", () => {
    const { note, siteEntered, load, text } = setup();
    note.show({ kind: "tip", strong: "tip" });
    setOnline(false);
    siteEntered();
    load();
    expect(text()).toBe(OFFLINE);
  });

  it("does not question a site that is known to open", () => {
    const { store, siteEntered, load, text } = setup();
    store.update((s) => ({ ...s, targetUrl: "https://www.melon.com/" }));
    siteEntered();
    load();
    expect(text()).toBeNull();
  });

  it("neither loads nor asks about a site that is known to refuse the cube", () => {
    const { store, siteEntered, text, loading } = setup();
    store.update((s) => ({ ...s, targetUrl: "https://www.youtube.com/" }));
    siteEntered();
    vi.advanceTimersByTime(SLOW_SITE_MS);
    expect(loading()).toBe(false);
    expect(text()).toBeNull();
  });

  it("drops the slow note once the site opens after all", () => {
    const { store, load, text } = setup();
    store.update((s) => ({ ...s, targetUrl: "https://slow.example/" }));
    vi.advanceTimersByTime(SLOW_SITE_MS);
    expect(text()).toBe(SLOW);
    load();
    expect(text()).toBeNull();
  });

  it("drops a site note when the visitor switches to the card", () => {
    const { store, siteEntered, load, text } = setup();
    siteEntered();
    load();
    store.update((s) => ({ ...s, liveMode: "card" }));
    expect(text()).toBeNull();
  });
});
