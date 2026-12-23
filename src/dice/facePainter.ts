/**
 * Paints one cube face onto a 2D canvas: background, stickers, imprint, and the
 * site card. No Three.js here, so the cube, the shelf pictures and tests share it.
 */

import type { AppState, FaceId, FaceImprint, FaceState } from "../app/state";
import { STICKER_UNIT } from "../app/stickers";
import { hostOf } from "../util/url";

export const FACE_SIZE = 1024;

const FONT_STACK = '"Pretendard Variable", "Apple SD Gothic Neo", system-ui, sans-serif';
const EMOJI_STACK = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
/** Widest an imprint may be, as a fraction of the face. */
const IMPRINT_MAX_WIDTH = 0.86;

/** Paint everything the visitor sees on one face. `selectedId` outlines the sticker being edited. */
export function paintFace(
  ctx: CanvasRenderingContext2D,
  s: AppState,
  faceId: FaceId,
  selectedId: string | null = null
): void {
  paintBackground(ctx, s, s.faces[faceId]);
  if (faceId === s.liveFace && s.liveMode === "card") paintSiteCard(ctx, s);
  paintDecoration(ctx, s.faces[faceId], selectedId);
}

/** Where the site card sits on its face, as fractions of the face. */
const CARD = { x: 0.12, y: 0.17, w: 0.76, h: 0.66 } as const;

export function isOnSiteCard(u: number, v: number): boolean {
  return u >= CARD.x && u <= CARD.x + CARD.w && v >= CARD.y && v <= CARD.y + CARD.h;
}

/** Rounded-corner radius of the cube as a fraction of its side, from the 8..40 slider. */
export function cornerRatio(radius: number): number {
  return (radius / 40) * 0.16;
}

function paintBackground(ctx: CanvasRenderingContext2D, s: AppState, face: FaceState): void {
  const W = FACE_SIZE;
  const H = FACE_SIZE;
  const baseColor = face.baseColor;
  ctx.save();
  ctx.clearRect(0, 0, W, H);

  // Base gradient.
  const baseGrad = ctx.createLinearGradient(0, 0, W, H);
  baseGrad.addColorStop(0, lighten(baseColor, 0.08));
  baseGrad.addColorStop(1, darken(baseColor, 0.12));
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  // Hue-shifted accent wash.
  ctx.globalCompositeOperation = "screen";
  const hueGrad = ctx.createLinearGradient(0, H, W, 0);
  hueGrad.addColorStop(0, hsla(s.hue, 80, 60, 0.18));
  hueGrad.addColorStop(1, hsla((s.hue + 60) % 360, 80, 60, 0.10));
  ctx.fillStyle = hueGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";

  // Glow ring just inside the edge, following the cube's rounded corners.
  if (s.glow > 0.02) {
    const inset = W * 0.035;
    ctx.lineWidth = W * 0.004 + s.glow * 12;
    ctx.strokeStyle = withAlpha(s.accent, 0.35 + s.glow * 0.5);
    ctx.shadowColor = s.accent;
    ctx.shadowBlur = 46 * s.glow;
    roundRect(ctx, inset, inset, W - 2 * inset, H - 2 * inset, W * cornerRatio(s.radius));
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Soft top-left highlight (aero / holo).
  if (s.preset === "holo" || s.preset === "aero") {
    const glare = ctx.createRadialGradient(W * 0.25, H * 0.2, 0, W * 0.25, H * 0.2, W * 0.6);
    glare.addColorStop(0, "rgba(255,255,255,0.45)");
    glare.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = glare;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";
  }

  // Holographic stripe shimmer.
  if (s.preset === "holo") {
    ctx.globalAlpha = 0.18;
    for (let i = -W; i < W * 2; i += 56) {
      const stripeGrad = ctx.createLinearGradient(i, 0, i + 56, H);
      stripeGrad.addColorStop(0, "rgba(255,255,255,0.0)");
      stripeGrad.addColorStop(0.5, "rgba(255,255,255,0.8)");
      stripeGrad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = stripeGrad;
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 24, 0);
      ctx.lineTo(i + 80, H);
      ctx.lineTo(i + 56, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function paintDecoration(ctx: CanvasRenderingContext2D, face: FaceState, selectedId: string | null): void {
  const W = FACE_SIZE;
  if (face.imprint?.text) paintImprint(ctx, face.imprint);

  for (const s of face.stickers) {
    const size = W * STICKER_UNIT * s.scale;
    ctx.save();
    ctx.translate(s.u * W, s.v * W);
    ctx.rotate((s.rotation * Math.PI) / 180);
    ctx.font = `${size}px ${EMOJI_STACK}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#0e1330";
    ctx.fillText(s.glyph, 0, 0);
    if (s.id === selectedId) paintSelection(ctx, size);
    ctx.restore();
  }
}

function paintImprint(ctx: CanvasRenderingContext2D, im: FaceImprint): void {
  const W = FACE_SIZE;
  ctx.save();
  ctx.shadowColor = im.color;
  ctx.shadowBlur = 12 + im.glow * 36;
  ctx.fillStyle = im.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const wanted = Math.round(W * (im.size / 256));
  ctx.font = `800 ${wanted}px ${im.fontFamily}`;
  // Long text shrinks to fit instead of running off the face.
  const fitted = fitFontSize(wanted, ctx.measureText(im.text).width, W * IMPRINT_MAX_WIDTH);
  if (fitted !== wanted) ctx.font = `800 ${fitted}px ${im.fontFamily}`;
  ctx.fillText(im.text, W / 2, W / 2);
  ctx.restore();
}

export function fitFontSize(wanted: number, widthAtWanted: number, maxWidth: number): number {
  return widthAtWanted > maxWidth ? Math.floor((wanted * maxWidth) / widthAtWanted) : wanted;
}

/** Ink and lemon double outline, readable on any face colour. */
function paintSelection(ctx: CanvasRenderingContext2D, size: number): void {
  const r = size * 0.6;
  for (const [color, width] of [["#0e1330", 16], ["#ffe14d", 8]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    roundRect(ctx, -r, -r, r * 2, r * 2, 28);
    ctx.stroke();
  }
}

/**
 * Paint a browser-window-style preview card representing the live target
 * site, on top of the already-painted themed panel. Used by "card" mode so
 * the live face shows something meaningful when the real iframe is hidden
 * (e.g. the site sends X-Frame-Options: DENY).
 */
function paintSiteCard(ctx: CanvasRenderingContext2D, s: AppState): void {
  const W = FACE_SIZE;
  const accent = s.accent;

  const host = hostOf(s.targetUrl);

  // ---- inner card ----
  const cx = W * CARD.x, cy = W * CARD.y, cw = W * CARD.w, ch = W * CARD.h;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = W * 0.045;
  ctx.shadowOffsetY = W * 0.012;
  ctx.fillStyle = "rgba(12,15,26,0.84)";
  roundRect(ctx, cx, cy, cw, ch, W * 0.045);
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // ---- title bar: traffic lights + address pill ----
  const barH = ch * 0.15;
  const dotR = barH * 0.13;
  const dotY = cy + barH * 0.5;
  ["#ff5f57", "#febc2e", "#28c840"].forEach((c, i) => {
    ctx.fillStyle = c;
    circle(ctx, cx + cw * 0.06 + i * dotR * 3, dotY, dotR);
  });
  const pillX = cx + cw * 0.28, pillW = cw * 0.64;
  const pillH = barH * 0.5, pillY = dotY - pillH / 2;
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  roundRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fill();
  ctx.fillStyle = "rgba(231,233,242,0.92)";
  ctx.font = `500 ${Math.round(barH * 0.34)}px ${FONT_STACK}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(truncate(host, 30), pillX + pillW * 0.06, dotY);

  // ---- divider ----
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = Math.max(1, W * 0.0015);
  ctx.beginPath();
  ctx.moveTo(cx, cy + barH);
  ctx.lineTo(cx + cw, cy + barH);
  ctx.stroke();

  // ---- body: headline + host line ----
  const bodyX = cx + cw * 0.08;
  ctx.fillStyle = "#f7f8ff";
  ctx.font = `800 ${Math.round(ch * 0.13)}px ${FONT_STACK}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText("라이브 사이트", bodyX, cy + barH + ch * 0.28);
  ctx.fillStyle = "rgba(200,205,242,0.85)";
  ctx.font = `500 ${Math.round(ch * 0.075)}px ${FONT_STACK}`;
  ctx.fillText(truncate(host, 34), bodyX, cy + barH + ch * 0.45);

  // ---- CTA pill ----
  const ctaW = cw * 0.46, ctaH = ch * 0.16;
  const ctaX = bodyX, ctaY = cy + ch * 0.72;
  const g = ctx.createLinearGradient(ctaX, ctaY, ctaX + ctaW, ctaY + ctaH);
  g.addColorStop(0, accent);
  g.addColorStop(1, lighten(accent, 0.22));
  ctx.fillStyle = g;
  roundRect(ctx, ctaX, ctaY, ctaW, ctaH, ctaH / 2);
  ctx.fill();
  ctx.fillStyle = "#0b0f1a";
  ctx.font = `800 ${Math.round(ctaH * 0.42)}px ${FONT_STACK}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("입장 →", ctaX + ctaW * 0.16, ctaY + ctaH / 2);

  ctx.restore();
}

function circle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function truncate(text: string, n: number): string {
  return text.length > n ? text.slice(0, n - 1) + "…" : text;
}

// ---------- color helpers ----------
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, Math.min(w, h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function lighten(hex: string, t: number): string {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex({ r: Math.min(255, r + (255 - r) * t), g: Math.min(255, g + (255 - g) * t), b: Math.min(255, b + (255 - b) * t) });
}
function darken(hex: string, t: number): string {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex({ r: r * (1 - t), g: g * (1 - t), b: b * (1 - t) });
}
function withAlpha(hex: string, a: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${a})`;
}
function hsla(h: number, s: number, l: number, a: number): string {
  return `hsla(${h},${s}%,${l}%,${a})`;
}
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
function rgbToHex({ r, g, b }: { r: number; g: number; b: number }): string {
  const v = (1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
  return "#" + v.toString(16).slice(1);
}
