import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { History } from "../app/history";
import { Selection } from "../app/selection";
import { defaultState, Store, type AppState } from "../app/state";
import { StickerEditor } from "../app/stickerEditor";
import { ViewController } from "../app/viewController";
import type { SceneHandles } from "../dice/scene";
import { hashToState } from "../share/hash";
import { OLD_LINK } from "../share/oldLink.fixture";
import { shortUrl } from "../util/url";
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
  return {
    store, history, setTargetUrl, load,
    input: chrome.bar.querySelector<HTMLInputElement>("#site-url")!,
    chips: () => [...chrome.bar.querySelectorAll<HTMLElement>(".site-menu:not([hidden]) .site-chip")],
    error: () => chrome.bar.querySelector(".address__msg")!.textContent,
    pressed: () => chrome.keys.querySelector('.seg__item[aria-pressed="true"]')?.textContent,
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

  it("reloads the unchanged address", () => {
    const received = hashToState(OLD_LINK)!;
    const { store, history, setTargetUrl, load, submit } = setup(received);
    submit();
    load();
    expect(setTargetUrl).toHaveBeenCalledWith("https://example.com/");
    expect(store.get()).toBe(received);
    expect(history.undo()).toBe(false);
  });

  it("opens another address as a change that can be undone", () => {
    const { store, history, submit } = setup(hashToState(OLD_LINK)!);
    submit("example.com/other");
    expect(store.get().targetUrl).toBe("https://example.com/other");
    expect(history.undo()).toBe(true);
    expect(store.get().targetUrl).toBe("https://example.com");
  });
});

describe("ui/stage address strip", () => {
  beforeEach(() => { vi.useFakeTimers(); setOnline(true); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); document.body.replaceChildren(); });

  it("opens a site by its name", () => {
    const { store, submit, pressed } = setup(defaultState());
    submit("네이버 웹툰");
    expect(store.get().targetUrl).toBe("https://comic.naver.com/");
    expect(pressed()).toBe("카드");
    expect(document.querySelector(".toast")?.textContent).toContain("네이버 웹툰");
  });

  it("goes back to the real site when an open one follows a refused one", () => {
    const { store, submit, pressed } = setup({ ...defaultState(), liveMode: "card" });
    submit("youtube.com");
    submit("melon.com");
    expect(store.get().liveMode).toBe("iframe");
    expect(pressed()).toBe("사이트");
  });

  it("keeps the cube and offers sites when a name is unknown", () => {
    const { store, input, submit, error, chips } = setup(defaultState());
    submit("우리 반 홈페이지");
    expect(store.get().targetUrl).toBe(defaultState().targetUrl);
    expect(error()).toContain("주소를 적어 주세요");
    expect(chips().length).toBeGreaterThan(0);
    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    expect([error(), input.value]).toEqual(["", shortUrl(defaultState().targetUrl)]);
  });

  it("opens a suggested site with one press", () => {
    const { store, input, chips } = setup(defaultState());
    input.dispatchEvent(new Event("focus"));
    chips()[0].click();
    expect(store.get().targetUrl).toBe("https://page.kakao.com/");
    expect(chips()).toHaveLength(0);
  });

  it("selects the old address again after the first tap has moved the caret", () => {
    const { input } = setup(defaultState());
    input.dispatchEvent(new Event("focus"));
    input.setSelectionRange(3, 3);
    input.dispatchEvent(new Event("click"));
    vi.advanceTimersByTime(1);
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, input.value.length]);
  });
});
