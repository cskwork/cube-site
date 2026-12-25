/**
 * Letterings for the text on a face. They ship with the app, so a shared cube
 * reads the same in every browser. Each stylesheet loads on first use.
 */

import type { AppState } from "../app/state";

export interface ImprintFont {
  id: string;
  label: string;
  /** What a cube stores. The first three are strings that links made earlier already carry. */
  value: string;
  /** Other stored strings that mean this lettering. */
  also?: string[];
  family: string;
  weight: number;
  css: () => Promise<unknown>;
}

export const IMPRINT_FONTS: readonly ImprintFont[] = [
  {
    id: "gothic", label: "고딕", family: "Noto Sans KR", weight: 800,
    value: '"Pretendard Variable", "Apple SD Gothic Neo", system-ui, sans-serif',
    also: ['"Apple SD Gothic Neo", system-ui, sans-serif'],
    css: () => import("@fontsource/noto-sans-kr/800.css")
  },
  {
    id: "serif", label: "명조", family: "Nanum Myeongjo", weight: 800,
    value: 'ui-serif, "Apple SD Gothic Neo", Georgia, serif',
    css: () => import("@fontsource/nanum-myeongjo/800.css")
  },
  {
    id: "mono", label: "타자기", family: "Nanum Gothic Coding", weight: 700,
    value: 'ui-monospace, "SF Mono", Menlo, monospace',
    css: () => import("@fontsource/nanum-gothic-coding/700.css")
  },
  { id: "sign", label: "간판", family: "Do Hyeon", weight: 400, value: '"Do Hyeon"', css: () => Promise.resolve() },
  { id: "hand", label: "손글씨", family: "Gaegu", weight: 700, value: '"Gaegu"', css: () => import("@fontsource/gaegu/700.css") }
];

export function imprintFont(stored: string): ImprintFont | undefined {
  return IMPRINT_FONTS.find((f) => f.value === stored || f.also?.includes(stored));
}

const FALLBACK = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans CJK KR", "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';

/** Value for `ctx.font`. A lettering this version does not know is used as it was stored. */
export function canvasFont(stored: string, px: number): string {
  const f = imprintFont(stored);
  return f ? `${f.weight} ${px}px "${f.family}", ${FALLBACK}` : `800 ${px}px ${stored}`;
}

const ready = new Set<string>();

/**
 * Loads the letterings a cube uses. Resolves to true when something new
 * arrived, so the faces need painting again.
 */
export async function loadImprintFonts(s: Pick<AppState, "faces">): Promise<boolean> {
  if (!document.fonts?.load) return false;
  const wanted = s.faces.flatMap(({ imprint }) => {
    const font = imprint && imprintFont(imprint.fontFamily);
    return font && !ready.has(font.id + imprint.text) ? [{ font, text: imprint.text }] : [];
  });
  const loaded = await Promise.all(wanted.map(async ({ font, text }) => {
    try {
      await font.css();
      await document.fonts.load(`${font.weight} 64px "${font.family}"`, text);
      ready.add(font.id + text);
      return true;
    } catch {
      return false; // offline: the fallback lettering stays, and the next edit tries again
    }
  }));
  return loaded.some(Boolean);
}
