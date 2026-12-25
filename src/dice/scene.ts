/**
 * Three.js scene: the cube, the camera, and the live site laid over one face.
 *
 * The interactive site is a regular 2D <iframe> on top of the canvas, sized
 * each frame to the live face's square on screen. We chose this over
 * CSS3DRenderer because Chrome's CSS-3D hit-testing for iframes is unreliable
 * (docs/adr/0001). The iframe therefore cannot tilt; `leanMatrix` in views.ts
 * leans the cube behind it instead, so it still looks like part of the cube.
 */

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { FaceId } from "../app/state";
import type { FaceTexture } from "./faceTextures";
import { cornerRatio } from "./facePainter";
import { projectFace, squareWithin, type Square } from "./siteSquare";
import {
  CUBE_SIZE, easeOutExpo, faceDot, frontOf, leanMatrix, orbit, overviewOf, slerpPosition, type Vec3
} from "./views";

/** "front" looks straight at the live face, "overview" at its shoulder, a face id at that face. */
export type ViewTarget = "front" | "overview" | FaceId;

const FRONT_DISTANCE = 4.1;
const OVERVIEW_DISTANCE = 3.7;
/** How squarely the live face must point at the camera before the flat iframe covers it. */
const SITE_FACING_DOT = 0.97;
/** A face at a steeper angle than this counts as out of sight. */
const FACE_IN_VIEW_DOT = 0.55;
/** Rim of painted face left visible around the live site, as a fraction of the face. */
const SITE_INSET = 0.055;
/** Narrowest layout the site gets; on small screens it is scaled down instead of squeezed. */
const SITE_MIN_WIDTH = 400;

export interface FaceHit { faceId: FaceId; u: number; v: number }

export interface SceneHandles {
  canvas: HTMLCanvasElement;
  iframe: HTMLIFrameElement;
  /** Fires when the visitor starts turning the cube by hand. */
  onOrbitStart(fn: () => void): void;
  /** Off while a sticker is being dragged, so the drag does not turn the cube. */
  setOrbitEnabled(on: boolean): void;
  setIframeVisible(visible: boolean): void;
  setLiveFace(faceId: FaceId): void;
  /** Swap the live face's WebGL map to an external texture (html-canvas mode), or null to restore. */
  setLiveFaceTexture(texture: THREE.Texture | null): void;
  setTargetUrl(url: string): void;
  /** Corner radius of the cube, from the 8..40 slider. */
  setCornerRadius(radius: number): void;
  pickFace(clientX: number, clientY: number): FaceHit | null;
  isFaceInView(faceId: FaceId): boolean;
  setView(target: ViewTarget, opts?: { animate?: boolean; durationMs?: number }): void;
  /** Orbit the camera by azimuth / polar steps (radians). */
  orbitBy(dTheta: number, dPhi?: number): void;
  /** Render the cube from each camera position into its own 2D canvas (transparent ground). */
  captureViews(positions: Vec3[], width: number, height: number): HTMLCanvasElement[];
}

export function createScene(
  container: HTMLElement,
  faces: FaceTexture[],
  initial: { liveFace: FaceId; targetUrl: string; radius: number }
): SceneHandles {
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  camera.position.set(...frontOf(initial.liveFace, FRONT_DISTANCE));
  camera.lookAt(0, 0, 0);

  const scene = new THREE.Scene();
  // Bright booth light: colours on the cube match the swatches the visitor picked.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc3c8e8, Math.PI * 0.92));
  const key = new THREE.DirectionalLight(0xffffff, 0.55);
  key.position.set(-3, 6, 5);
  scene.add(key);

  const materials = faces.map((f) => new THREE.MeshStandardMaterial({ map: f.texture, roughness: 0.5, metalness: 0 }));
  const cube = new THREE.Mesh(cubeGeometry(initial.radius), materials);
  cube.matrixAutoUpdate = false;
  scene.add(cube);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.classList.add("stage-canvas");
  container.appendChild(canvas);

  const iframe = createSiteFrame(initial.targetUrl);
  container.appendChild(iframe);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.12;
  controls.rotateSpeed = 0.32;
  controls.enablePan = false;
  controls.minDistance = 2.4;
  controls.maxDistance = 9;

  let liveFace: FaceId = initial.liveFace;
  let liveTexOverride: THREE.Texture | null = null;
  let cornerRadius = initial.radius;
  let siteWanted = true;
  let rotating = false;
  let tween: { from: Vec3; to: Vec3; start: number; dur: number } | null = null;
  /** The named view the camera rests on; null once the visitor turns the cube by hand. */
  let resting: ViewTarget | null = "front";
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  controls.addEventListener("start", () => { rotating = true; tween = null; resting = null; });
  controls.addEventListener("end", () => { rotating = false; });

  function cameraPosition(): Vec3 {
    return [camera.position.x, camera.position.y, camera.position.z];
  }

  function leanCube(from: Vec3): void {
    cube.matrix.fromArray(leanMatrix(from));
    cube.updateMatrixWorld(true);
  }

  // ---------- live site overlay ----------
  function siteRect(): Square {
    const reach = CUBE_SIZE / 2 * (1 - 2 * SITE_INSET);
    return squareWithin(projectFace(liveFace, reach, cube.matrixWorld, camera, container.clientWidth, container.clientHeight));
  }

  function syncIframe(): void {
    const show = siteWanted && !rotating && !tween && faceDot(liveFace, cameraPosition()) > SITE_FACING_DOT;
    iframe.style.display = show ? "" : "none";
    if (!show) return;
    const { left, top, size } = siteRect();
    const layout = Math.max(SITE_MIN_WIDTH, Math.round(size));
    const scale = size / layout;
    const faceSize = size / (1 - 2 * SITE_INSET);
    const radius = Math.max(8, faceSize * (cornerRatio(cornerRadius) - SITE_INSET * 0.5));
    iframe.style.left = `${Math.round(left)}px`;
    iframe.style.top = `${Math.round(top)}px`;
    iframe.style.width = iframe.style.height = `${layout}px`;
    iframe.style.transform = scale < 1 ? `scale(${scale})` : "";
    iframe.style.borderRadius = `${radius / scale}px`;
  }

  // ---------- camera ----------
  function viewPosition(target: ViewTarget): Vec3 {
    // A frame narrower than it is tall needs the camera further back to fit the cube's width.
    const fit = Math.max(1, 1 / camera.aspect);
    if (target === "overview") return overviewOf(liveFace, OVERVIEW_DISTANCE * fit);
    return frontOf(target === "front" ? liveFace : target, FRONT_DISTANCE * fit);
  }

  function moveCamera(to: Vec3, animate: boolean, dur: number): void {
    if (!animate || reducedMotion.matches) {
      tween = null;
      camera.position.set(...to);
      controls.update();
      return;
    }
    tween = { from: cameraPosition(), to, start: performance.now(), dur };
  }

  function stepTween(now: number): void {
    if (!tween) return;
    const t = Math.min(1, (now - tween.start) / tween.dur);
    camera.position.set(...slerpPosition(tween.from, tween.to, easeOutExpo(t)));
    if (t >= 1) tween = null;
  }

  function setView(target: ViewTarget, opts: { animate?: boolean; durationMs?: number } = {}): void {
    resting = target;
    moveCamera(viewPosition(target), opts.animate ?? true, opts.durationMs ?? 520);
  }

  function resize(): void {
    const w = container.clientWidth;
    const h = Math.max(1, container.clientHeight);
    if (w === 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (resting !== null && !tween) setView(resting, { animate: false });
  }
  new ResizeObserver(resize).observe(container);
  resize();

  function frame(now: number): void {
    stepTween(now);
    controls.update();
    leanCube(cameraPosition());
    syncIframe();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- picking ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function pickFace(clientX: number, clientY: number): FaceHit | null {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, 1 - ((clientY - rect.top) / rect.height) * 2);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(cube, false)[0];
    if (!hit?.face || !hit.uv) return null;
    return { faceId: hit.face.materialIndex as FaceId, u: hit.uv.x, v: 1 - hit.uv.y };
  }

  // ---------- live face ----------
  function setLiveFaceTexture(texture: THREE.Texture | null): void {
    const mat = materials[liveFace];
    mat.map = texture ?? faces[liveFace].texture;
    mat.needsUpdate = true;
    liveTexOverride = texture;
  }

  function captureViews(positions: Vec3[], width: number, height: number): HTMLCanvasElement[] {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    try {
      r.setPixelRatio(1);
      r.setSize(width, height, false);
      const cam = new THREE.PerspectiveCamera(camera.fov, width / height, 0.1, 100);
      return positions.map((p) => {
        cam.position.set(...p);
        cam.lookAt(0, 0, 0);
        leanCube(p); // the next frame() leans it back for the on-screen camera
        r.render(scene, cam);
        const out = document.createElement("canvas");
        out.width = width;
        out.height = height;
        out.getContext("2d")?.drawImage(r.domElement, 0, 0);
        return out;
      });
    } finally {
      r.dispose();
      r.forceContextLoss();
    }
  }

  return {
    canvas,
    iframe,
    onOrbitStart: (fn) => controls.addEventListener("start", fn),
    setOrbitEnabled: (on) => { controls.enabled = on; },
    setIframeVisible: (visible) => { siteWanted = visible; },
    setLiveFace: (faceId) => {
      if (liveTexOverride) setLiveFaceTexture(null);
      liveFace = faceId;
    },
    setLiveFaceTexture,
    setTargetUrl: (url) => navigateFrame(iframe, url),
    setCornerRadius: (radius) => {
      if (radius === cornerRadius) return;
      cornerRadius = radius;
      cube.geometry.dispose();
      cube.geometry = cubeGeometry(radius);
    },
    pickFace,
    isFaceInView: (faceId) => faceDot(faceId, tween ? tween.to : cameraPosition()) > FACE_IN_VIEW_DOT,
    setView,
    orbitBy: (dTheta, dPhi = 0) => {
      resting = null;
      moveCamera(orbit(tween ? tween.to : cameraPosition(), dTheta, dPhi), true, 360);
    },
    captureViews
  };
}

function cubeGeometry(radius: number): THREE.BufferGeometry {
  return new RoundedBoxGeometry(CUBE_SIZE, CUBE_SIZE, CUBE_SIZE, 6, cornerRatio(radius) * CUBE_SIZE);
}

/**
 * Setting `src` would add an entry to the tab's history, and the back key would
 * then walk through old sites inside the cube while the page seems not to react.
 */
function navigateFrame(iframe: HTMLIFrameElement, url: string): void {
  // Replacing an address with a fragment by itself does not load it again.
  if (iframe.contentWindow && !url.includes("#")) iframe.contentWindow.location.replace(url);
  else iframe.src = url;
}

function createSiteFrame(src: string): HTMLIFrameElement {
  const iframe = document.createElement("iframe");
  iframe.className = "stage-iframe";
  iframe.src = src;
  iframe.setAttribute("referrerpolicy", "no-referrer");
  iframe.setAttribute("title", "라이브 사이트");
  iframe.setAttribute(
    "allow",
    "accelerometer; autoplay; camera; clipboard-read; clipboard-write; encrypted-media; fullscreen; gyroscope; microphone; picture-in-picture; web-share"
  );
  // Same-origin best effort: keep target=_blank links inside the cube.
  iframe.addEventListener("load", () => {
    try {
      const doc = iframe.contentDocument;
      if (!doc || doc.querySelector('base[data-cube-injected="1"]')) return;
      const base = doc.createElement("base");
      base.setAttribute("target", "_self");
      base.setAttribute("data-cube-injected", "1");
      doc.head.insertBefore(base, doc.head.firstChild);
    } catch {
      /* cross-origin → out of reach by spec; new tabs are unavoidable */
    }
  });
  return iframe;
}
