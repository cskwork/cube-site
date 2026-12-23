/**
 * Wires the app together: state, history, shelf, scene and the two screen
 * regions (viewfinder and control screen). Rules live in the modules it calls.
 */

import { createFaceTextures, repaintFace } from "../dice/faceTextures";
import { createScene } from "../dice/scene";
import { detectMode } from "../htmlCanvas/adapter";
import { createLiveFaceController } from "../htmlCanvas/liveFace";
import { hashToState, isCubeHash, stateToHash, writeToLocationHash } from "../share/hash";
import { forgetUnsavedLink, rememberUnsavedLink, restoreUnsavedLink } from "../share/unsavedLink";
import { attachCubeInput } from "../ui/cubeInput";
import { openCube } from "../ui/shelfPanel";
import { createStageChrome } from "../ui/stage";
import type { StageNote } from "../ui/stageNote";
import { toast } from "../ui/toast";
import { createTools } from "../ui/tools";
import { debounce, el, on } from "../util/dom";
import { resolveArrival } from "./arrival";
import { History } from "./history";
import { OwnCube, type Displaced } from "./ownCube";
import { revealAfter } from "./reveal";
import { Selection } from "./selection";
import { Shelf, SHELF_KEY } from "./shelf";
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
  const displaced = own.displace(arrival.displaced);

  const store = new Store(arrival.state);
  const history = new History(store);
  const selection = new Selection();
  const stickers = new StickerEditor(store, selection, history);

  // ---------- stage ----------
  const viewfinder = el("div", { class: "viewfinder" });
  const stage = el("section", { class: "app-stage", "aria-label": "3D 사이트 큐브" }, [viewfinder]);
  const shell = el("div", { class: "app-shell" }, [stage]);
  root.appendChild(shell);

  const faces = createFaceTextures();
  const scene = createScene(viewfinder, faces, store.get());
  const view = new ViewController(scene);
  const chrome = createStageChrome({ store, selection, stickers, view, scene, viewfinder });
  stage.prepend(chrome.bar);
  stage.append(chrome.keys);
  const input = attachCubeInput({ scene, container: viewfinder, store, history, stickers, view });

  // Experimental HTML-in-Canvas live face; a no-op on unsupported browsers.
  const liveCanvas = createLiveFaceController(store, scene, () => view.showingSite(), () => {
    syncLiveFace();
    toast("이 브라우저에서는 HTML-in-Canvas가 그려지지 않아 실제 사이트로 보여 드려요.", "warn");
  });
  function syncLiveFace(): void {
    const { liveMode } = store.get();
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
  shell.append(createTools(store, {
    selection, stickers, shelf, history,
    showFace: (face) => view.showFace(face),
    print: { capture, emptyArt: asset("img/print-empty.webp") }
  }).root);

  // ---------- painting ----------
  let painted: { state: AppState; selected: string | null } | null = null;
  function paint(): void {
    const now = { state: store.get(), selected: selection.get() };
    faces.forEach((ft) => {
      if (needsPaint(painted, now, ft.faceId)) repaintFace(ft, now.state, now.selected);
    });
    painted = now;
  }
  paint();
  selection.subscribe(paint);

  // ---------- reacting to edits ----------
  function saveCube(cube: AppState): void {
    if (own.maySave(cube)) saveToStorage(cube);
  }
  const saveSoon = debounce(save, SAVE_DELAY_MS);
  let unsaved = false;
  function save(): void {
    if (!unsaved) return;
    unsaved = false;
    saveCube(store.get());
    writeToLocationHash(store.get());
  }
  function saveBeforeLeaving(): void {
    if (unsaved) rememberUnsavedLink(location.hash, stateToHash(store.get()));
    save();
  }

  let last = store.get();
  store.subscribe((s) => {
    const prev = last;
    last = s;
    if (s.targetUrl !== prev.targetUrl) scene.setTargetUrl(s.targetUrl);
    if (s.liveFace !== prev.liveFace) scene.setLiveFace(s.liveFace);
    scene.setCornerRadius(s.radius);
    paint();
    if (!input.holdingSticker()) view.reveal(revealAfter(prev, s));
    syncLiveFace();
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
    if (k === "z" && !e.shiftKey) { if (history.undo()) e.preventDefault(); }
    else if ((k === "z" && e.shiftKey) || k === "y") { if (history.redo()) e.preventDefault(); }
  });

  // ---------- links and other tabs ----------
  // A cube link pasted into the open tab changes only the hash; nothing reloads.
  on(window, "hashchange", () => {
    if (!isCubeHash(location.hash)) return;
    if (readLink() === null) { toast(BROKEN_LINK_MESSAGE, "warn"); return; }
    const next = resolveArrival(readLink(), store.get());
    if (!next.received) return;
    if (unsaved) saveCube(store.get()); // an edit made just before the link still belongs to the old cube
    const replaced = own.displace(next.displaced);
    history.checkpoint();
    store.set(next.state);
    announceArrival(chrome.note, { store, history }, replaced);
  });
  on(window, "storage", (ev) => {
    if ((ev as StorageEvent).key === SHELF_KEY) shelf.reload();
  });

  // ---------- opening ----------
  // Start on the shoulder so the cube reads as a cube, then turn to the site.
  syncLiveFace();
  scene.setView("overview", { animate: false });
  view.showSite({ durationMs: 1100 });

  saveCube(store.get());
  if (isCubeHash(location.hash) && readLink() === null) {
    toast(BROKEN_LINK_MESSAGE, "warn");
  }
  if (arrival.received) announceArrival(chrome.note, { store, history }, displaced);
  else showCoach(chrome.note, scene.onOrbitStart, asset("img/coach.webp"));
}

function readLink(): AppState | null {
  return hashToState(location.hash);
}

function announceArrival(note: StageNote, app: { store: Store; history: History }, displaced: Displaced | null): void {
  note.show(displaced
    ? {
        kind: "link",
        strong: "링크로 받은 큐브예요.",
        text: displaced.kept
          ? "꾸미던 내 큐브는 보관함에 있어요."
          : "저장 공간이 부족해서 꾸미던 내 큐브를 보관함에 넣지 못했어요. 내 큐브로 돌아가서 공유 링크를 복사해 두세요.",
        actions: [{
          label: "내 큐브로 돌아가기",
          // An unshelved cube gets no undo button: one tap would save the received cube over it.
          run: () => openCube(displaced.kept ? app : { store: app.store }, displaced.cube, "내 큐브로 돌아왔어요.")
        }]
      }
    : {
        kind: "link",
        strong: "링크로 받은 큐브예요.",
        text: "이어서 꾸며도 받은 링크는 그대로예요.",
        actions: [{ label: "내 큐브 새로 만들기", run: () => openCube(app, defaultState(), "새 큐브를 꺼냈어요.") }]
      });
}

function showCoach(note: StageNote, onOrbitStart: (fn: () => void) => void, art: string): void {
  const storage = safeLocalStorage();
  if (storage?.getItem(COACH_KEY) === "1") return;
  let open = true;
  note.show({
    kind: "tip",
    strong: "빈 곳을 드래그하면 큐브가 돌아가요.",
    text: "사이트 면은 진짜 웹페이지라 바로 눌러 볼 수 있어요.",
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
  return (wasLive || isLive) && (wasLive !== isLive || a.liveMode !== b.liveMode || a.targetUrl !== b.targetUrl);
}

function isTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true;
  return target instanceof HTMLInputElement && !["range", "color", "button"].includes(target.type);
}

function safeLocalStorage(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}
