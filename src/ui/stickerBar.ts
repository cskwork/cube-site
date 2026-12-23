/** Keys for the sticker being edited. Takes the place of the view keys while one is selected. */

import type { StickerEditor } from "../app/stickerEditor";
import { el, on } from "../util/dom";
import { icon, type IconName } from "./icons";
import { FACE_FULL_MESSAGE } from "./messages";
import { toast } from "./toast";

export function createStickerBar(stickers: StickerEditor): HTMLElement {
  const keys: { name: IconName; label: string; run: () => void }[] = [
    { name: "smaller", label: "스티커 작게", run: () => stickers.scaleBy(1 / 1.15) },
    { name: "bigger", label: "스티커 크게", run: () => stickers.scaleBy(1.15) },
    { name: "tiltLeft", label: "왼쪽으로 기울이기", run: () => stickers.rotateBy(-15) },
    { name: "tiltRight", label: "오른쪽으로 기울이기", run: () => stickers.rotateBy(15) },
    { name: "copy", label: "스티커 복제", run: () => { if (!stickers.duplicate()) toast(FACE_FULL_MESSAGE, "warn"); } },
    { name: "trash", label: "스티커 떼기", run: () => stickers.remove() },
    { name: "check", label: "스티커 편집 마치기", run: () => stickers.deselect() }
  ];
  return el("div", { class: "sticker-bar", role: "toolbar", "aria-label": "고른 스티커 편집" }, keys.map(({ name, label, run }) => {
    const b = el("button", { type: "button", class: "key key--icon", "aria-label": label, title: label }, [icon(name, 20)]);
    on(b, "click", run);
    return b;
  }));
}
