import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { History } from "../app/history";
import { Selection } from "../app/selection";
import { Store, type AppState } from "../app/state";
import { StickerEditor } from "../app/stickerEditor";
import { ViewController } from "../app/viewController";
import type { SceneHandles } from "../dice/scene";
import { hashToState } from "../share/hash";
import { OLD_LINK } from "../share/oldLink.fixture";
import { createStageChrome } from "./stage";

/** The address strip on a received cube; only the 3D scene is a stand-in. */
function setup(state: AppState) {
  const store = new Store(state);
  const history = new History(store);
  const selection = new Selection();
  // Never attached to the page: the test decides when a load finishes.
  const iframe = document.createElement("iframe");
  const setTargetUrl = vi.fn();
  const scene = {
    iframe, setTargetUrl, setView: vi.fn(), onOrbitStart: vi.fn(), isFaceInView: () => true
  } as unknown as SceneHandles;
  const viewfinder = document.createElement("div");
  const chrome = createStageChrome({
    store, selection, stickers: new StickerEditor(store, selection, history),
    view: new ViewController(scene), scene, viewfinder
  });
  document.body.append(viewfinder, chrome.bar);
  const load = (): void => { iframe.dispatchEvent(new Event("load")); };
  load();
  chrome.note.show({ kind: "link", strong: "received" });
  return {
    store, history, setTargetUrl, load,
    note: () => viewfinder.querySelector(".note strong")?.textContent ?? null,
    submit: (typed?: string) => {
      const input = chrome.bar.querySelector<HTMLInputElement>("#site-url")!;
      if (typed !== undefined) input.value = typed;
      chrome.bar.querySelector("form")!.dispatchEvent(new Event("submit", { cancelable: true }));
    }
  };
}

function setOnline(online: boolean): void {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
}

describe("ui/stage address strip on a link from the earlier site", () => {
  beforeEach(() => { vi.useFakeTimers(); setOnline(true); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); document.body.replaceChildren(); });

  it("reloads the unchanged address and keeps the way back to the own cube", () => {
    const received = hashToState(OLD_LINK)!;
    const { store, history, setTargetUrl, load, note, submit } = setup(received);
    submit();
    load();
    expect(note()).toBe("received");
    expect(setTargetUrl).toHaveBeenCalledWith("https://example.com/");
    expect(store.get()).toBe(received);
    expect(history.undo()).toBe(false);
  });

  it("reports being offline in a toast next to the received-link note", () => {
    const { load, note, submit } = setup(hashToState(OLD_LINK)!);
    setOnline(false);
    submit();
    load();
    expect(note()).toBe("received");
    expect(document.querySelector(".toast")?.textContent).toContain("인터넷에 연결되어 있지 않아요.");
  });

  it("opens another address as a change that can be undone", () => {
    const { store, history, submit } = setup(hashToState(OLD_LINK)!);
    submit("example.com/other");
    expect(store.get().targetUrl).toBe("https://example.com/other");
    expect(history.undo()).toBe(true);
    expect(store.get().targetUrl).toBe("https://example.com");
  });
});
