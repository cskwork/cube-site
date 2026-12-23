/**
 * Loading state of the live site, and the notes that help when it does not
 * appear. A site note describes one attempt, so the next attempt or a finished
 * load takes it away; a received-link note stays, as it holds the way back.
 */

import { onChange, type Store } from "../app/state";
import { el, on } from "../util/dom";
import type { StageNote } from "./stageNote";
import { toast } from "./toast";

export interface SiteLoadingDeps {
  store: Store;
  iframe: HTMLIFrameElement;
  viewfinder: HTMLElement;
  note: StageNote;
}

/** After this long without a response the visitor is told what to try. */
export const SLOW_SITE_MS = 9000;

const OFFLINE = { strong: "인터넷에 연결되어 있지 않아요.", text: "연결한 뒤 띄우기를 다시 눌러 주세요." };

/** Returns the function to call when the visitor enters an address by hand. */
export function watchSiteLoading({ store, iframe, viewfinder, note }: SiteLoadingDeps): () => void {
  viewfinder.appendChild(el("div", { class: "vf-loading", role: "status" }, [
    el("span", { class: "vf-loading__bar", "aria-hidden": "true" }),
    el("span", { class: "vf-loading__text" }, ["사이트 불러오는 중"])
  ]));
  let timer: number | undefined;
  let entered = false;
  const useCard = { label: "스타일 카드로 보기", run: () => store.update((s) => ({ ...s, liveMode: "card" })) };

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
    if (!entered || store.get().liveMode !== "iframe") return;
    entered = false;
    if (!navigator.onLine) {
      if (note.kind) toast(`${OFFLINE.strong} ${OFFLINE.text}`, "warn");
      else note.show({ kind: "site", ...OFFLINE });
    } else if (!note.kind) {
      note.show({
        kind: "site", strong: "화면이 비어 보이나요?",
        text: "그렇다면 다른 곳에 띄우는 걸 막아 둔 사이트예요.", actions: [useCard]
      });
    }
  });
  onChange(store, (s) => s.targetUrl, () => {
    note.close();
    entered = false;
    if (store.get().liveMode === "iframe") setLoading(true);
  });
  // Site notes are about the real site; the card has nothing to load.
  onChange(store, (s) => s.liveMode, closeSiteNote);
  if (store.get().liveMode === "iframe") setLoading(true);
  return () => {
    if (note.kind !== "link") note.close();
    if (store.get().liveMode !== "iframe") return;
    entered = true;
    setLoading(true);
  };
}
