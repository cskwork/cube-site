/**
 * Single source of truth for the cube portal.
 * Tiny pub-sub store; no framework. Persists to localStorage on every
 * change; serializes to URL hash for sharing.
 */

export type PresetId = "y2k" | "aero" | "pastel" | "holo" | "bento";
export type FaceId = 0 | 1 | 2 | 3 | 4 | 5;
/**
 * Live-face source:
 *  - "iframe":      real interactive <iframe> overlay (default, all browsers)
 *  - "card":        styled Canvas2D preview card painted on the WebGL face
 *  - "html-canvas": experimental — live HTML painted onto the face via the
 *                   Chrome HTML-in-Canvas API (drawElementImage). Flag/OT-gated.
 */
export type LiveMode = "iframe" | "card" | "html-canvas";

export interface FaceImprint {
  text: string;
  color: string;
  glow: number;       // 0..1
  size: number;       // 12..96
  fontFamily: string; // names a lettering, see dice/imprintFonts.ts
  /** Middle of the text on the face, 0..1. Absent means the middle of the face. */
  u?: number;
  v?: number;
}

export interface FaceSticker {
  id: string;
  glyph: string;      // emoji or short string
  u: number;          // 0..1 face coord
  v: number;          // 0..1 face coord
  scale: number;      // 0.4..2.0
  rotation: number;   // degrees
}

export interface FaceState {
  baseColor: string;
  imprint?: FaceImprint;
  stickers: FaceSticker[];
}

export interface AppState {
  version: 1;
  preset: PresetId;
  hue: number;          // 0..360
  glow: number;         // 0..1
  radius: number;       // 8..40
  accent: string;
  fontFamily: string;
  /** Face index for the live target-site face. 0 = +X, 1 = -X, 2 = +Y, 3 = -Y, 4 = +Z, 5 = -Z */
  liveFace: FaceId;
  selectedFace: FaceId;
  faces: FaceState[]; // length 6
  /** Site rendered inside the cube's live face. Runtime-editable in the address strip. */
  targetUrl: string;
  /** Live-face source: real <iframe>, or styled fallback card. */
  liveMode: LiveMode;
  lastSavedAt?: number;
}

export const FACE_LABELS_KO: Record<FaceId, string> = {
  0: "오른",
  1: "왼",
  2: "윗",
  3: "밑",
  4: "앞",
  5: "뒤"
};

export const PRESETS: Record<PresetId, Pick<AppState, "accent" | "hue" | "glow" | "radius" | "fontFamily"> & {
  faceColors: [string, string, string, string, string, string];
  label: string;
}> = {
  y2k: {
    label: "Y2K Cyber",
    accent: "#ff5fa2",
    hue: 320,
    glow: 0.75,
    radius: 24,
    fontFamily: '"Pretendard Variable", "Apple SD Gothic Neo", system-ui, sans-serif',
    faceColors: ["#ff5fa2", "#5ce1ff", "#8c52ff", "#ffd166", "#06d6a0", "#ef476f"]
  },
  aero: {
    label: "Frutiger Aero",
    accent: "#8ecae6",
    hue: 200,
    glow: 0.55,
    radius: 28,
    fontFamily: '"Pretendard Variable", "Apple SD Gothic Neo", system-ui, sans-serif',
    faceColors: ["#bde0fe", "#a2d2ff", "#cdb4db", "#caffbf", "#fdffb6", "#ffadad"]
  },
  pastel: {
    label: "Soft Pastel",
    accent: "#ddb6ff",
    hue: 280,
    glow: 0.35,
    radius: 22,
    fontFamily: '"Pretendard Variable", "Apple SD Gothic Neo", system-ui, sans-serif',
    faceColors: ["#ffe5ec", "#d4f1f4", "#ddb6ff", "#fff1e6", "#e2f0cb", "#c1d8ff"]
  },
  holo: {
    label: "Holographic",
    accent: "#c0c0ff",
    hue: 240,
    glow: 0.85,
    radius: 30,
    fontFamily: '"Pretendard Variable", "Apple SD Gothic Neo", system-ui, sans-serif',
    faceColors: ["#cfd8ff", "#ffd6ff", "#c0f0ff", "#d0ffc0", "#ffe0c0", "#e0c0ff"]
  },
  bento: {
    label: "Bento Minimal",
    accent: "#0b0f1a",
    hue: 0,
    glow: 0.1,
    radius: 12,
    fontFamily: '"Pretendard Variable", "Apple SD Gothic Neo", system-ui, sans-serif',
    faceColors: ["#f6f6f6", "#ececec", "#e0e0e0", "#fafafa", "#f0f0f0", "#dcdcdc"]
  }
};

/** Value ranges, shared by the controls that edit a field and by validate(). */
export const LIMITS = {
  hue: [0, 360],
  glow: [0, 1],
  radius: [8, 40],
  imprintSize: [8, 200],
  stickerScale: [0.4, 2.5]
} as const satisfies Record<string, readonly [number, number]>;

/** Imprint length offered by the text field; longer imported text is cut here too. */
export const IMPRINT_MAX_CHARS = 20;
/** Far above what a share link can carry; stops a crafted state from stalling the painter. */
const STICKERS_PER_FACE_MAX = 200;
const GLYPH_MAX_UNITS = 32;

export function clamp(v: number, [min, max]: readonly [number, number]): number {
  return Math.min(max, Math.max(min, v));
}

export function defaultState(): AppState {
  const p = PRESETS.holo;
  return {
    version: 1,
    preset: "holo",
    hue: p.hue,
    glow: p.glow,
    radius: p.radius,
    accent: p.accent,
    fontFamily: p.fontFamily,
    liveFace: 4,
    selectedFace: 4,
    targetUrl: defaultTargetUrl(),
    liveMode: "iframe",
    faces: p.faceColors.map((c) => ({ baseColor: c, stickers: [] }))
  };
}

function defaultTargetUrl(): string {
  return typeof __TARGET_SITE__ !== "undefined" ? __TARGET_SITE__.url : "https://example.com";
}

/** Copy of the state with one face replaced; every per-face edit goes through here. */
export function updateFace(s: AppState, faceId: FaceId, edit: (f: FaceState) => FaceState): AppState {
  const next = edit(s.faces[faceId]);
  if (next === s.faces[faceId]) return s;
  return { ...s, faces: s.faces.map((f, i) => (i === faceId ? next : f)) };
}

/** Apply a preset to state without losing user stickers/imprints. */
export function applyPreset(s: AppState, preset: PresetId): AppState {
  const p = PRESETS[preset];
  return {
    ...s,
    preset,
    hue: p.hue,
    glow: p.glow,
    radius: p.radius,
    accent: p.accent,
    fontFamily: p.fontFamily,
    faces: s.faces.map((f, i) => ({ ...f, baseColor: p.faceColors[i] ?? f.baseColor }))
  };
}

export type Listener = (s: AppState) => void;

export class Store {
  private state: AppState;
  private listeners = new Set<Listener>();

  constructor(initial: AppState) {
    this.state = initial;
  }

  get(): AppState { return this.state; }

  set(next: AppState): void {
    this.state = { ...next, lastSavedAt: Date.now() };
    for (const l of this.listeners) l(this.state);
  }

  update(mut: (s: AppState) => AppState): void {
    this.set(mut(this.state));
  }

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

/** Runs `fn` when one value read from the state changes. */
export function onChange<T>(store: Store, read: (s: AppState) => T, fn: (value: T) => void): void {
  let last = read(store.get());
  store.subscribe((s) => {
    const value = read(s);
    if (value === last) return;
    last = value;
    fn(value);
  });
}

const LS_KEY = "ipgyeong-cube.state.v1";

export function loadFromStorage(): AppState | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    return validate(parsed);
  } catch {
    return null;
  }
}

export function saveToStorage(s: AppState): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(s));
  } catch {
    /* quota / private mode — ignore */
  }
}

/** Coerce any value into a valid FaceId (0..5); fall back to `def`. */
function toFaceId(v: unknown, def: FaceId): FaceId {
  return Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 5
    ? (v as FaceId)
    : def;
}

function isHttpUrl(v: unknown): v is string {
  if (typeof v !== "string") return false;
  try {
    const { protocol } = new URL(v);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
/**
 * A safe CSS hex color. Colors from untrusted state reach two unsafe sinks:
 * hexToRgb() in faceTextures (string ops that throw on non-strings) and a raw
 * CSS `style.cssText` interpolation in livePanel (CSS-injection).
 * Gating them here closes both.
 */
function isHexColor(v: unknown): v is string {
  return typeof v === "string" && HEX_COLOR.test(v);
}

function isPresetId(v: unknown): v is PresetId {
  return typeof v === "string" && Object.hasOwn(PRESETS, v);
}

/** A finite number inside the range, or the fallback when it is not a number at all. */
function toNumber(v: unknown, range: readonly [number, number], fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? clamp(v, range) : fallback;
}

/** Only ever assigned to `ctx.font`, which ignores invalid values; a length cap is enough. */
function toFontFamily(v: unknown, fallback: string): string {
  return typeof v === "string" && v.trim() && v.length <= 200 ? v : fallback;
}

/**
 * Forward-compat + corruption-proof validation. Runs on every state that
 * enters from an untrusted source (localStorage, URL hash). Returns a new,
 * immutable copy — never mutates the input. If the shape is fundamentally
 * wrong, falls back to a fresh default state.
 */
export function validate(s: AppState): AppState {
  if (s?.version !== 1 || !Array.isArray(s.faces) || s.faces.length !== 6) {
    return defaultState();
  }
  if (s.liveMode !== "iframe" && s.liveMode !== "card" && s.liveMode !== "html-canvas") {
    s = { ...s, liveMode: "iframe" };
  }
  // targetUrl becomes iframe.src: only http(s) is allowed, so a shared link
  // can't smuggle in a javascript:/data: URL that runs in this page's origin.
  if (!isHttpUrl(s.targetUrl)) {
    s = { ...s, targetUrl: defaultTargetUrl() };
  }
  // Clamp face indices — an out-of-range liveFace makes FACE_CORNERS[liveFace]
  // undefined and kills the render loop; selectedFace indexes faces[] in the UI.
  const liveFace = toFaceId(s.liveFace, 4);
  const selectedFace = toFaceId(s.selectedFace, 4);
  if (liveFace !== s.liveFace || selectedFace !== s.selectedFace) {
    s = { ...s, liveFace, selectedFace };
  }
  const presetId: PresetId = isPresetId(s.preset) ? s.preset : "holo";
  const preset = PRESETS[presetId];
  return {
    ...s,
    preset: presetId,
    // accent flows into hexToRgb (crash) and a raw CSS interpolation (injection).
    accent: isHexColor(s.accent) ? s.accent : preset.accent,
    hue: toNumber(s.hue, LIMITS.hue, preset.hue),
    glow: toNumber(s.glow, LIMITS.glow, preset.glow),
    radius: toNumber(s.radius, LIMITS.radius, preset.radius),
    fontFamily: toFontFamily(s.fontFamily, preset.fontFamily),
    faces: s.faces.map((f, i) => validateFace(f, preset.faceColors[i], preset.fontFamily))
  };
}

function validateFace(raw: FaceState | null | undefined, fallbackColor: string, fallbackFont: string): FaceState {
  const face = (raw && typeof raw === "object" ? raw : {}) as FaceState;
  return {
    ...face,
    baseColor: isHexColor(face.baseColor) ? face.baseColor : fallbackColor,
    stickers: validateStickers(face.stickers),
    imprint: validateImprint(face.imprint, fallbackFont)
  };
}

/** Drops unreadable stickers, clamps the rest onto the face and keeps ids unique (the editor selects by id). */
function validateStickers(raw: unknown): FaceSticker[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: FaceSticker[] = [];
  for (const st of raw.slice(0, STICKERS_PER_FACE_MAX) as (Partial<FaceSticker> | null)[]) {
    if (!st || typeof st.glyph !== "string" || !st.glyph) continue;
    let id = typeof st.id === "string" && st.id ? st.id.slice(0, 64) : `s${out.length}`;
    while (seen.has(id)) id += "_";
    seen.add(id);
    out.push({
      id,
      glyph: st.glyph.slice(0, GLYPH_MAX_UNITS),
      u: toNumber(st.u, [0, 1], 0.5),
      v: toNumber(st.v, [0, 1], 0.5),
      scale: toNumber(st.scale, LIMITS.stickerScale, 1),
      rotation: toNumber(st.rotation, [-360, 360], 0)
    });
  }
  return out;
}

function validateImprint(im: Partial<FaceImprint> | undefined | null, fallbackFont: string): FaceImprint | undefined {
  if (!im || typeof im !== "object" || typeof im.text !== "string" || !im.text.trim()) return undefined;
  return {
    text: im.text.slice(0, IMPRINT_MAX_CHARS),
    color: isHexColor(im.color) ? im.color : "#ffffff",
    glow: toNumber(im.glow, LIMITS.glow, 0.4),
    size: toNumber(im.size, LIMITS.imprintSize, 64),
    fontFamily: toFontFamily(im.fontFamily, fallbackFont),
    ...(typeof im.u === "number" ? { u: toNumber(im.u, [0, 1], 0.5) } : {}),
    ...(typeof im.v === "number" ? { v: toNumber(im.v, [0, 1], 0.5) } : {})
  };
}
