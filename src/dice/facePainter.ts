/**
 * Paints one cube face onto a 2D canvas: background, stickers, imprint, and the
 * site card. No Three.js here, so the cube, the shelf pictures and tests share it.
 */

import type { AppState, FaceId, FaceImprint, FaceState } from "../app/state";
import { shownMode, siteCard } from "../app/sites";
import { STICKER_UNIT } from "../app/stickers";
import { iconPath, type IconName } from "../ui/icons";
import { hostOf } from "../util/url";
import { imprintBox } from "./imprint";
import { canvasFont } from "./imprintFonts";
import { isPlate, PICTURE_SHARE, siteCardBox } from "./siteCardBox";

export const FACE_SIZE = 1024;
const INK = "#0e1330";

const FONT_STACK = '"Pretendard Variable", "Apple SD Gothic Neo", system-ui, sans-serif';
const EMOJI_STACK = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

/** Paint everything the visitor sees on one face. `selectedId` outlines the sticker being edited. */
export function paintFace(
  ctx: CanvasRenderingContext2D,
  s: AppState,
  faceId: FaceId,
  selectedId: string | null = null
): void {
  paintBackground(ctx, s, s.faces[faceId]);
  // Also under a live site: while that steps aside, the face still says which site it carries.
  if (faceId === s.liveFace) paintSiteCard(ctx, s);
  paintDecoration(ctx, s.faces[faceId], selectedId);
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
  const box = imprintBox(im);
  ctx.shadowColor = im.color;
  // A small text keeps its edges: the glow shrinks with it.
  ctx.shadowBlur = (12 + im.glow * 36) * Math.min(1, (box.size * W) / 180);
  ctx.fillStyle = im.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = canvasFont(im.fontFamily, Math.floor(box.size * W));
  ctx.fillText(im.text, box.u * W, box.v * W);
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
 * The card that names the site on its face: a small window with the site's name,
 * its colour and a picture of what people do there. No logos, only our own drawing.
 */
function paintSiteCard(ctx: CanvasRenderingContext2D, s: AppState): void {
  const W = FACE_SIZE;
  const { name, color, motif } = siteCard(s.targetUrl);
  const box = siteCardBox(s.faces[s.liveFace]);
  const plate = isPlate(box);
  const x = W * box.x, y = W * box.y, w = W * box.w, h = W * box.h;
  const pad = plate ? h * 0.2 : w * 0.075;
  // The picture is a band on top of the card, or a tile at the start of the plate.
  const pictureW = plate ? h : w;
  const pictureH = plate ? h : h * PICTURE_SHARE;
  const r = W * (plate ? 0.035 : 0.045);
  ctx.save();

  ctx.shadowColor = "rgba(14,19,48,0.35)";
  ctx.shadowBlur = W * 0.035;
  ctx.shadowOffsetY = W * 0.014;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.shadowColor = "transparent";

  // ---- picture ----
  ctx.save();
  roundRect(ctx, x, y, w, h, r);
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(x, y, pictureW, pictureH);
  const middleY = y + pictureH * (plate ? 0.5 : 0.56);
  if (!plate) {
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    circle(ctx, x + w * 0.5, middleY, pictureH * 0.4);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    for (let i = 0; i < 3; i++) circle(ctx, x + pad + i * w * 0.042, y + h * 0.075, w * 0.012);
  }
  paintIcon(ctx, motif, x + pictureW / 2, middleY, pictureH * (plate ? 0.6 : 0.5), 1.7);
  ctx.restore();

  // ---- open key ----
  const keyH = plate ? h * 0.6 : h * 0.17;
  // A site that opens in the cube says so; the arrow means a new tab.
  const opensHere = shownMode(s) !== "card";
  const keyW = opensHere ? keyH * 1.75 : keyH;
  const keyX = x + w - pad - keyW;
  const keyY = y + (plate ? (h - keyH) / 2 : pictureH + (h - pictureH - keyH) / 2);
  ctx.fillStyle = INK;
  roundRect(ctx, keyX, keyY, keyW, keyH, keyH * 0.28);
  ctx.fill();
  if (opensHere) {
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 ${Math.round(keyH * 0.5)}px ${FONT_STACK}`;
    ctx.fillText("열기", keyX + keyW / 2, keyY + keyH * 0.53);
  } else paintIcon(ctx, "external", keyX + keyW / 2, keyY + keyH / 2, keyH * 0.56, 2.4);

  // ---- name and address ----
  const textX = plate ? x + pictureW + pad : x + pad;
  const textW = keyX - textX - w * 0.03;
  const line = (text: string, weight: number, wanted: number, atY: number): void => {
    ctx.font = `${weight} ${wanted}px ${FONT_STACK}`;
    ctx.font = `${weight} ${fitFontSize(wanted, ctx.measureText(text).width, textW)}px ${FONT_STACK}`;
    ctx.fillText(text, textX, atY);
  };
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const title = truncate(name, 16);
  const host = truncate(hostOf(s.targetUrl), 30);
  // A low plate has room for one line.
  const nameOnly = plate && h < W * 0.15;
  ctx.fillStyle = INK;
  if (nameOnly) line(title, 800, Math.round(h * 0.46), y + h * 0.66);
  else line(title, 800, Math.round(h * (plate ? 0.36 : 0.145)), y + h * (plate ? 0.5 : 0.76));
  ctx.fillStyle = "#464c6e";
  if (!nameOnly) line(host, 600, Math.round(h * (plate ? 0.2 : 0.066)), y + h * (plate ? 0.79 : 0.88));

  ctx.strokeStyle = INK;
  ctx.lineWidth = W * 0.007;
  roundRect(ctx, x, y, w, h, r);
  ctx.stroke();
  ctx.restore();
}

/** A white line drawing from the icon set, centred on a point. */
function paintIcon(ctx: CanvasRenderingContext2D, name: IconName, cx: number, cy: number, size: number, lineWidth: number): void {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = lineWidth;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.stroke(iconPath(name));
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
