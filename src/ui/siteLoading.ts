/**
 * Loading state of the live site, and the notes that help when it does not
 * appear. A site note describes one attempt, so the next attempt or a finished
 * load takes it away. Sites known to refuse the cube never get here: they are
 * cards from the start (app/sites.ts).
 */

import { shownMode, siteOf } from "../app/sites";
import { onChange, type Store } from "../app/state";
import { el, on } from "../util/dom";
import type { StageNote } from "./stageNote";

export interface SiteLoadingDeps {
  store: Store;
  iframe: HTMLIFrameElement;
  viewfinder: HTMLElement;
  note: StageNote;
}

/** After this long without a response the visitor is told what to try. */
export const SLOW_SITE_MS = 9000;

/** Returns the function to call when the visitor enters an address by hand. */
export function watchSiteLoading({ store, iframe, viewfinder, note }: SiteLoadingDeps): () => void {
  viewfinder.appendChild(el("div", { class: "vf-loading", role: "status" }, [
    el("span", { class: "vf-loading__bar", "aria-hidden": "true" }),
    el("span", { class: "vf-loading__text" }, ["사이트 불러오는 중"])
  ]));
  let timer: number | undefined;
  let entered = false;
  const loadsSite = (): boolean => shownMode(store.get()) === "iframe";
  const useCard = { label: "카드로 바꾸기", run: () => store.update((s) => ({ ...s, liveMode: "card" })) };

  const setLoading = (loading: boolean): void => {
    viewfinder.toggleAttribute("data-loading", loading);
    clearTimeout(timer);
    if (!loading) return;
    timer = window.setTimeout(() => {
      viewfinder.removeAttribute("data-loading");
      if (note.kind) return;
      note.show({
        kind: "site", strong: "사이트가 아직 열리지 않았어요.",
        text: "주소와 인터넷 연결을 확인하거나 카드로 바꿔 보세요.", actions: [useCard]
      });
    }, SLOW_SITE_MS);
  };
  const closeSiteNote = (): void => { if (note.kind === "site") note.close(); };

  on(iframe, "load", () => {
    setLoading(false);
    closeSiteNote();
    // A refused site fires "load" too and cannot be told apart, so offer the way out for each entered address.
    if (!entered || !loadsSite()) return;
    entered = false;
    if (navigator.onLine && siteOf(store.get().targetUrl)) return; // known to open
    note.show(navigator.onLine
      ? {
          kind: "site", strong: "하얗거나 회색 화면만 보이나요?",
          text: "다른 곳에 뜨는 걸 막아 둔 사이트일 때 그래요.", actions: [useCard]
        }
      : { kind: "site", strong: "인터넷에 연결되어 있지 않아요.", text: "연결한 뒤 띄우기를 다시 눌러 주세요." });
  });
  onChange(store, (s) => s.targetUrl, () => {
    note.close();
    entered = false;
    setLoading(loadsSite());
  });
  // The first-visit tip and site help both talk about what was on the face before.
  onChange(store, shownMode, () => {
    note.close();
    if (!loadsSite()) setLoading(false);
  });
  if (loadsSite()) setLoading(true);
  return () => {
    note.close();
    if (!loadsSite()) return;
    entered = true;
    setLoading(true);
  };
}
