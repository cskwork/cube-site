import type { Store } from "../app/state";
import { buildShareUrl } from "../share/hash";
import { copyText } from "../util/dom";
import { toast } from "./toast";

/** Copies the current cube as a link and says so. Used by the footer and the 공유 panel. */
export async function copyShareLink(store: Store): Promise<void> {
  try {
    await copyText(buildShareUrl(store.get()));
    toast("링크가 복사됐어요. 친구한테 보내 봐요.");
  } catch {
    toast("복사하지 못했어요. 주소창의 주소를 직접 복사해 주세요.", "warn");
  }
}
