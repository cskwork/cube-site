import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultState, Store } from "../app/state";
import { SLOW_SITE_MS, watchSiteLoading } from "./siteLoading";
import { StageNote } from "./stageNote";

const OFFLINE = "인터넷에 연결되어 있지 않아요.";
const BLANK = "화면이 비어 보이나요?";
const SLOW = "사이트가 아직 열리지 않았어요.";

function setup() {
  const store = new Store({ ...defaultState(), liveMode: "iframe" });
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

  it("keeps a received-link note and reports being offline in a toast", () => {
    const { note, siteEntered, load, text } = setup();
    note.show({ kind: "link", strong: "received" });
    setOnline(false);
    siteEntered();
    load();
    expect(text()).toBe("received");
    expect(document.querySelector(".toast")?.textContent).toContain(OFFLINE);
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
