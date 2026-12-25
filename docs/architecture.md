# Architecture

Cube Site is a static, client-only app: Vite builds TypeScript + Three.js into `dist/`, and there is no server or API. All state lives in the browser (memory, `localStorage`, and the URL hash).

## Components

| Module | Path | Responsibility |
|---|---|---|
| Entry | `src/main.ts` | Loads fonts and CSS, calls `bootstrap()`. |
| Bootstrap | `src/app/bootstrap.ts` | Resolves the initial cube (`arrival.ts`), builds the stage, scene, tools and history, and wires the store subscription that repaints, syncs the iframe and persists. |
| Store + validation | `src/app/state.ts` | `AppState` type, preset table, a small pub-sub `Store`, `localStorage` load/save, and `validate()`, which repairs any state coming from an untrusted source. |
| Undo/redo | `src/app/history.ts` | Snapshots the store at the start of each burst of edits (default 600 ms idle, 60 steps). Face selection is not an undo step. |
| Stickers | `src/app/stickers.ts`, `stickerEditor.ts`, `selection.ts` | Rules as pure functions over one face; one set of commands for the key bar, panel, keyboard and dragging; which sticker is selected (not part of the cube, so never saved or undone). |
| Shelf | `src/app/shelf.ts` | 보관함: named cubes in `localStorage` (`cube-site.shelf.v1`). Re-reads before every write so two tabs do not overwrite each other. |
| Links in | `src/app/arrival.ts`, `src/app/ownCube.ts`, `src/share/unsavedLink.ts` | Decides whether a link is the visitor's own cube or a received one, and which cube must go to the shelf first. |
| What is shown | `src/app/reveal.ts`, `viewController.ts` | After an edit, turns the camera to what changed and moves the live site aside while decorating. |
| Known sites | `src/app/sites.ts` | Names, addresses, refusals and card looks of common sites. `shownMode()` decides whether a face shows the site or its card, also for links made earlier; the stored cube is not changed. |
| Received cube | `src/app/linkTrail.ts`, `src/ui/receivedStrip.ts` | The link as received and the own cube to return to travel in `history.state`. The first change to a received cube pushes one history entry, so "back" shows it again. |
| Text on a face | `src/dice/imprint.ts`, `imprintFonts.ts` | Size, box and place of the text; letterings shipped with the app and loaded on first use. |
| 3D scene | `src/dice/scene.ts` | Three.js renderer, `OrbitControls`, the cube with six `CanvasTexture` faces, the 2D `<iframe>` overlay that follows the live face, camera tweens, face picking, and off-screen capture for the photo strip. |
| Camera math | `src/dice/views.ts` | Front / overview / orbit camera positions, easing, and the cabinet-projection lean of the cube as pure functions (unit-tested without WebGL). |
| Face painter | `src/dice/facePainter.ts` (`faceTextures.ts` wraps it for Three.js) | Paints base color, stickers and imprint text for each face onto a 1024 px canvas; also paints the card of the target site on the live face, which shows whenever the iframe steps aside. `siteCardBox.ts` places it clear of text. |
| HTML-in-Canvas adapter | `src/htmlCanvas/adapter.ts` | Feature-detects `CanvasRenderingContext2D.drawElementImage`, creates a hidden `<canvas layoutsubtree>` with a live DOM child, and repaints it on `onpaint`. Sets both the older (`layoutsubtree`) and the newer (`content="drawable"` + `drawable` child) opt-in. |
| Live-face controller | `src/htmlCanvas/liveFace.ts`, `livePanel.ts` | Turns that canvas into a `THREE.CanvasTexture` on the live face, ticks it once a second, and tears down on any error. |
| Share codec | `src/share/hash.ts` | `AppState` ↔ `#cube=<base64url(JSON)>` with shortened keys; every decode goes through `validate()`. |
| Photo strip | `src/share/printStrip.ts` | Lays out four camera captures on a 600×1800 strip and draws the footer. |
| UI | `src/ui/` | `addressStrip.ts` (site name or address, suggestions), `stage.ts` (큐브 / 사이트 / 카드 switch), `siteLoading.ts` (loading state; slow, blocked and offline notes), `cubeInput.ts` (pointer and keyboard on the cube), `tools.ts` with one file per panel, `stageNote.ts`, `toast.ts`. |

## Data flow

```mermaid
flowchart LR
  H["URL hash #cube=…"] -->|hashToState + validate| B[bootstrap]
  LS[(localStorage)] -->|loadFromStorage + validate| B
  B --> S[Store]
  UI["ui/stage.ts, ui/tools.ts"] -->|store.update| S
  S -->|subscribe| HI[History]
  HI -->|undo/redo: store.set| S
  S -->|subscribe| R[paint]
  R --> FT[facePainter → 6 CanvasTextures]
  S <-->|keep / open| SH[(보관함)]
  FT --> SC[dice/scene.ts: Three.js cube]
  S -->|targetUrl, liveMode| IF["2D iframe overlay"]
  SC -->|per frame: project live-face corners| IF
  S -->|liveMode = html-canvas| LF[htmlCanvas/liveFace]
  LF -->|drawElementImage → CanvasTexture| SC
  S -->|debounced 240 ms| P["saveToStorage + writeToLocationHash"]
  SC -->|captureViews| PS[share/printStrip: 네컷 PNG]
```

1. On load, `resolveArrival()` prefers the share hash, then `localStorage`, then `defaultState()`. Both untrusted sources pass through `validate()`. If the link holds a different cube, the visitor's own is put on the shelf before anything overwrites it. The same happens on `hashchange`. If the shelf cannot be written, `OwnCube` blocks saving anything else over the visitor's saved cube until it is back on the stage or the shelf has room, and the strip above the tabs says so.
2. UI panels call `store.update()`. Each change notifies `History`, the repaint pipeline, the iframe sync and the live-canvas controller.
3. `paint()` only repaints faces whose state or theme changed.
4. Every animation frame, `syncIframe()` places the iframe over the live face, leaving a painted rim. `siteSquare.ts` finds the largest upright square inside the projected face, because the top and bottom faces roll on screen when the cube turns. It hides the iframe while the user drags, while a camera tween runs, while decorating, or when the face is not straight on (`SITE_FACING_DOT`). Below 400 px the site keeps its layout width and is scaled down.
5. Persistence is debounced 240 ms and writes both `localStorage` and the URL hash (`history.replaceState`, so edits do not add history entries; the first change to a received cube is the one exception). The site iframe navigates with `location.replace`, so the back key never walks through old sites inside the cube. Leaving the page saves at once.

## External dependencies

- Runtime: `three` 0.171 (renderer, `OrbitControls`), `@fontsource/do-hyeon` (self-hosted display font).
- Build/test: Vite 6, TypeScript 5.7, Vitest 2 with `happy-dom`.
- Browser APIs: WebGL, `<iframe>`, Canvas 2D, Web Share API (optional), Chrome's experimental `drawElementImage` (optional, Origin Trial or flag).
- Build-time env (all optional): `TARGET_*`, `OT_TOKEN` (injected into an `origin-trial` meta tag by a Vite plugin in `vite.config.ts`), `BASE_PATH`.

## Failure handling

- **Corrupt or hostile state.** `validate()` falls back to `defaultState()` if the shape is wrong, clamps `liveFace`/`selectedFace` to 0..5 and every number to its range, drops unreadable stickers, accepts only hex colors (they reach a CSS `style` string in `livePanel.ts`), and accepts only `http:`/`https:` target URLs (the value becomes `iframe.src`).
- **Sites that refuse framing.** `X-Frame-Options` / `frame-ancestors` cannot be detected from the parent. Sites listed as refusing in `sites.ts` are never loaded and appear as cards; for others the stage shows a hint that offers the card.
- **HTML-in-Canvas unavailable or failing.** `detectMode()` returns `"fallback"`, `createHtmlCanvasSource()` returns `null`, and `bootstrap` keeps the iframe visible. Any exception in setup or update triggers `teardown()` in `liveFace.ts`, which restores the painted face.
- **Storage errors.** `localStorage` quota or private-mode errors are swallowed in `saveToStorage()`; the URL hash still carries the state. A failed shelf write is reported, and a shelf with unreadable data, in whole or in part, is copied to `cube-site.shelf.v1.broken` before it is written again.
- **No WebGL.** `main.ts` shows `startFailure.ts` instead of a blank page.
- **Cross-origin limits.** The `<base target="_self">` injection only works for same-origin targets; for others, popups open new tabs (browser security rule).

## Build and deploy

- `npm run build` → `dist/`. `BASE_PATH` sets Vite's `base` for sub-path hosting.
- `.github/workflows/pages.yml` publishes GitHub Pages from `main` with `BASE_PATH=/<repo>/`.
- `.github/workflows/ci.yml` runs typecheck, tests and the same base-path build on every pull request and on pushes to `main`.
- `vercel.json` builds the same `dist/` for the Vercel deployment.
