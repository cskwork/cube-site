/**
 * Wires the app together: state, history, shelf, scene and the two screen
 * regions (viewfinder and control screen). Rules live in the modules it calls.
 */

import { createFaceTextures, repaintFace } from "../dice/faceTextures";
import { loadImprintFonts } from "../dice/imprintFonts";
import { createScene } from "../dice/scene";
import { detectMode } from "../htmlCanvas/adapter";
import { createLiveFaceController } from "../htmlCanvas/liveFace";
import { designKey, hashToState, isCubeHash, stateToHash, writeToLocationHash } from "../share/hash";
import { forgetUnsavedLink, rememberUnsavedLink, restoreUnsavedLink } from "../share/unsavedLink";
import { attachCubeInput } from "../ui/cubeInput";
import { ReceivedStrip } from "../ui/receivedStrip";
import { openCube } from "../ui/shelfPanel";
import { createStageChrome } from "../ui/stage";
import type { StageNote } from "../ui/stageNote";
import { toast } from "../ui/toast";
import { createTools } from "../ui/tools";
import { debounce, el, on } from "../util/dom";
import { isUntouched, resolveArrival } from "./arrival";
import { History } from "./history";
import { isReceivedCube, readTrail, startsNewEntry, trailEntry, type LinkTrail } from "./linkTrail";
import { OwnCube } from "./ownCube";
import { revealAfter } from "./reveal";
import { Selection } from "./selection";
import { Shelf, SHELF_KEY } from "./shelf";
import { isBlocked, shownMode, siteHidesDecoration } from "./sites";
import { defaultState, loadFromStorage, saveToStorage, Store, type AppState, type FaceId } from "./state";
import { StickerEditor } from "./stickerEditor";
import { ViewController } from "./viewController";

const COACH_KEY = "cube-site.coach.v1";
const SAVE_DELAY_MS = 240;
const BROKEN_LINK_MESSAGE = "링크가 잘렸거나 망가져서 열지 못했어요. 링크 전체를 다시 복사해 주세요.";

export function bootstrap(root: HTMLElement): void {
  const shelf = new Shelf(safeLocalStorage());
  restoreUnsavedLink();
  const arrival = resolveArrival(readLink(), loadFromStorage());
  const own = new OwnCube(shelf);
  let displaced = own.displace(arrival.displaced);
  let trail: LinkTrail | null = readTrail(history.state);
  if (arrival.received) trail = { received: trail?.received ?? location.hash, own: displaced && stateToHash(displaced.cube) };
  history.replaceState(trailEntry(trail), "", location.href);

  const store = new Store(arrival.state);
  const edits = new History(store);
  const selection = new Selection();
  const stickers = new StickerEditor(store, selection, edits);

  // ---------- stage ----------
  const viewfinder = el("div", { class: "viewfinder" });
  const stage = el("section", { class: "app-stage", "aria-label": "3D 사이트 큐브" }, [viewfinder]);
  const shell = el("div", { class: "app-shell" }, [stage]);
  root.appendChild(shell);

  const faces = createFaceTextures();
  const scene = createScene(viewfinder, faces, { ...store.get(), targetUrl: frameUrl(store.get()) });
  const view = new ViewController(scene);
  const chrome = createStageChrome({ store, selection, stickers, view, scene, viewfinder });
  stage.prepend(chrome.bar);
  stage.append(chrome.keys);

  // Experimental HTML-in-Canvas live face; a no-op on unsupported browsers.
  const liveCanvas = createLiveFaceController(store, scene, () => view.showingSite(), () => {
    syncLiveFace();
    toast("이 브라우저에서는 HTML-in-Canvas가 그려지지 않아 실제 사이트로 보여 드려요.", "warn");
  });
  function syncLiveFace(): void {
    const liveMode = shownMode(store.get());
    // The iframe is also the fallback when HTML-in-Canvas is asked for but missing.
    const usesIframe = liveMode === "iframe" || (liveMode === "html-canvas" && detectMode() !== "native");
    scene.setIframeVisible(usesIframe && view.showingSite());
    liveCanvas.reconcile();
  }
  view.subscribe(syncLiveFace);
  view.subscribe(() => { if (view.showingSite()) selection.set(null); });

  // ---------- control screen ----------
  const asset = (path: string): string => `${import.meta.env.BASE_URL}${path}`;
  const capture: typeof scene.captureViews = (...args) => {
    selection.set(null); // the edit outline must not end up in the photo
    return scene.captureViews(...args);
  };
  const strip = new ReceivedStrip();
  const tools = createTools(store, {
    selection, stickers, shelf, history: edits, received: strip.root,
    showFace: (face) => view.showFace(face),
    print: { capture, emptyArt: asset("img/print-empty.webp") }
  });
  shell.append(tools.root);
  const input = attachCubeInput({
    scene, container: viewfinder, store, history: edits, stickers, view, editText: tools.openImprint
  });

  // ---------- painting ----------
  let painted: { state: AppState; selected: string | null } | null = null;
  function paint(): void {
    const now = { state: store.get(), selected: selection.get() };
    faces.forEach((ft) => {
      if (needsPaint(painted, now, ft.faceId)) repaintFace(ft, now.state, now.selected);
    });
    painted = now;
    void loadImprintFonts(now.state).then((arrived) => {
      if (!arrived) return;
      const { state } = painted!;
      faces.filter((ft) => state.faces[ft.faceId].imprint).forEach((ft) => repaintFace(ft, state, selection.get()));
    });
  }
  paint();
  selection.subscribe(paint);

  // ---------- reacting to edits ----------
  function saveCube(cube: AppState): void {
    if (own.maySave(cube)) saveToStorage(cube);
  }
  const saveSoon = debounce(() => save(), SAVE_DELAY_MS);
  let unsaved = false;
  function save(leaving = false): void {
    if (!unsaved) return;
    unsaved = false;
    saveCube(store.get());
    writeToLocationHash(store.get(), trailEntry(trail), !leaving && startsNewEntry(trail, location.hash, store.get()));
  }
  function saveBeforeLeaving(): void {
    if (unsaved) rememberUnsavedLink(location.hash, stateToHash(store.get()));
    save(true);
  }

  let last = store.get();
  store.subscribe((s) => {
    const prev = last;
    last = s;
    if (chrome.note.kind === "tip") chrome.note.close(); // whoever edits is past the first tip
    if (s.targetUrl !== prev.targetUrl) scene.setTargetUrl(frameUrl(s));
    if (s.liveFace !== prev.liveFace) scene.setLiveFace(s.liveFace);
    scene.setCornerRadius(s.radius);
    paint();
    if (!input.holding()) view.reveal(revealAfter(prev, s));
    syncLiveFace();
    syncStrip();
    unsaved = true;
    saveSoon();
  });
  // Leaving within the save delay must not lose the last edit.
  on(window, "pagehide", saveBeforeLeaving);
  on(document, "visibilitychange", () => {
    if (document.hidden) saveBeforeLeaving();
    else forgetUnsavedLink();
  });

  on(document, "keydown", (ev) => {
    const e = ev as KeyboardEvent;
    if (!(e.metaKey || e.ctrlKey) || e.altKey || isTextField(e.target)) return;
    const k = e.key.toLowerCase();
    if (k === "z" && !e.shiftKey) { if (edits.undo()) e.preventDefault(); }
    else if ((k === "z" && e.shiftKey) || k === "y") { if (edits.redo()) e.preventDefault(); }
  });

  // ---------- received cube ----------
  /** Whoever opens a cube sees it as its maker did: decoration first, the site one tap away. */
  function showAsOpened(opts?: { durationMs?: number }): void {
    if (siteHidesDecoration(store.get())) view.showFace(store.get().liveFace, opts);
    else view.showSite(opts);
  }
  const swapCube: typeof openCube = (...args) => {
    openCube(...args);
    showAsOpened();
  };
  function setAside(cube: AppState | null): void {
    displaced = own.displace(cube);
  }
  function showReceived(): void {
    const received = trail && hashToState(trail.received);
    if (!trail || !received) return;
    const current = store.get();
    setAside(isUntouched(current) ? null : current);
    trail = { ...trail, own: displaced && stateToHash(displaced.cube) };
    swapCube({ store, history: edits }, received, "받은 큐브를 다시 꺼냈어요.");
  }
  function syncStrip(): void {
    const cube = store.get();
    const mine = trail?.own ? hashToState(trail.own) : null;
    const kept = displaced?.kept ?? true;
    const goBack = mine && {
      label: "내 큐브로 돌아가기",
      // An unshelved cube gets no undo button: one tap would save the received cube over it.
      run: () => swapCube(kept ? { store, history: edits } : { store }, mine, "내 큐브로 돌아왔어요.")
    };
    const lost = "저장 공간이 부족해서 꾸미던 내 큐브를 보관함에 넣지 못했어요. 내 큐브로 돌아가서 공유 링크를 복사해 두세요.";
    if (!trail) strip.show(null);
    else if (isReceivedCube(trail, cube)) {
      strip.show({
        strong: "링크로 받은 큐브예요.",
        text: !mine ? "꾸며도 링크는 그대로예요." : kept ? "내 큐브는 보관함에 있어요." : lost,
        actions: [goBack || {
          label: "내 큐브 만들기", run: () => swapCube({ store, history: edits }, defaultState(), "새 큐브를 꺼냈어요.")
        }]
      });
    } else {
      const atRisk = goBack && !kept && designKey(mine) !== designKey(cube);
      strip.show({
        strong: "받은 큐브도 남아 있어요.",
        text: atRisk ? lost : undefined,
        actions: [...(atRisk ? [goBack] : []), { label: "받은 큐브 보기", run: showReceived }]
      });
    }
  }
  syncStrip();

  // ---------- links and other tabs ----------
  // A cube link pasted into the open tab changes only the hash; nothing reloads.
  on(window, "hashchange", () => {
    if (!isCubeHash(location.hash)) return;
    if (readLink() === null) { toast(BROKEN_LINK_MESSAGE, "warn"); return; }
    const current = store.get();
    const next = resolveArrival(readLink(), current);
    if (!next.received) return;
    if (unsaved) saveCube(current); // an edit made just before the link still belongs to the old cube
    // Back and forward land on an entry this app wrote; a link pasted into the tab has none.
    const visited = readTrail(history.state);
    if (visited) {
      if (!isReceivedCube(visited, current)) setAside(next.displaced);
      trail = { received: visited.received, own: displaced ? stateToHash(displaced.cube) : visited.own };
    } else {
      setAside(next.displaced);
      trail = { received: location.hash, own: displaced && stateToHash(displaced.cube) };
    }
    history.replaceState(trailEntry(trail), "", location.href);
    edits.checkpoint();
    store.set(next.state);
    showAsOpened();
  });
  on(window, "storage", (ev) => {
    if ((ev as StorageEvent).key === SHELF_KEY) shelf.reload();
  });

  // ---------- opening ----------
  // Start on the shoulder so the cube reads as a cube, then turn to the site.
  syncLiveFace();
  scene.setView("overview", { animate: false });
  showAsOpened({ durationMs: 1100 });

  saveCube(store.get());
  if (isCubeHash(location.hash) && readLink() === null) {
    toast(BROKEN_LINK_MESSAGE, "warn");
  }
  if (!trail) showCoach(chrome.note, scene.onOrbitStart, asset("img/coach.webp"), shownMode(store.get()) === "card");
}

function readLink(): AppState | null {
  return hashToState(location.hash);
}

/** A site that refuses the cube is never loaded: its card stands in for it. */
function frameUrl(s: AppState): string {
  return isBlocked(s.targetUrl) ? "about:blank" : s.targetUrl;
}

function showCoach(note: StageNote, onOrbitStart: (fn: () => void) => void, art: string, card: boolean): void {
  const storage = safeLocalStorage();
  if (storage?.getItem(COACH_KEY) === "1") return;
  let open = true;
  note.show({
    kind: "tip",
    strong: "빈 곳을 드래그하면 큐브가 돌아가요.",
    text: card ? "카드를 누르면 사이트가 새 탭에서 열려요." : undefined,
    art,
    onClose: () => {
      open = false;
      try { storage?.setItem(COACH_KEY, "1"); } catch { /* quota: the tip shows again next time */ }
    }
  });
  onOrbitStart(() => { if (open) note.close(); });
}

function needsPaint(
  before: { state: AppState; selected: string | null } | null,
  now: { state: AppState; selected: string | null },
  faceId: FaceId
): boolean {
  if (!before) return true;
  const a = before.state;
  const b = now.state;
  if (a.faces[faceId] !== b.faces[faceId]) return true;
  if ((["preset", "hue", "glow", "radius", "accent"] as const).some((k) => a[k] !== b[k])) return true;
  if (before.selected !== now.selected) {
    if (a.faces[faceId].stickers.some((st) => st.id === before.selected || st.id === now.selected)) return true;
  }
  const wasLive = a.liveFace === faceId;
  const isLive = b.liveFace === faceId;
  return (wasLive || isLive) && (wasLive !== isLive || shownMode(a) !== shownMode(b) || a.targetUrl !== b.targetUrl);
}

function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && !["range", "color", "button"].includes(target.type);
}

function safeLocalStorage(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}
