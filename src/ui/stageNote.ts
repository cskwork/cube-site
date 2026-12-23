/** One message card at the foot of the viewfinder: first-visit tip, received link, site help. */

import { el, on } from "../util/dom";
import { icon } from "./icons";

/** What a note is about; decides which news may take its place. */
export type NoteKind = "tip" | "link" | "site";

export interface NoteContent {
  kind: NoteKind;
  strong: string;
  text?: string;
  art?: string;
  actions?: { label: string; run: () => void }[];
  onClose?: () => void;
}

export class StageNote {
  private node: HTMLElement | null = null;
  private openKind: NoteKind | null = null;
  private onClose: (() => void) | undefined;

  /** The live region exists before its content, so screen readers announce each note. */
  constructor(private readonly host: HTMLElement) {
    host.setAttribute("role", "status");
  }

  show(content: NoteContent): void {
    this.close();
    const closeBtn = el("button", { type: "button", class: "note__close", "aria-label": "안내 닫기" }, [icon("close", 16)]);
    on(closeBtn, "click", () => this.close());
    const actions = (content.actions ?? []).map(({ label, run }) => {
      const b = el("button", { type: "button", class: "note__action" }, [label]);
      on(b, "click", () => { this.close(); run(); });
      return b;
    });
    this.node = el("div", { class: "note" }, [
      content.art ? el("img", { src: content.art, alt: "", width: "56", height: "56", decoding: "async" }) : null,
      el("div", { class: "note__body" }, [
        el("p", {}, [el("strong", {}, [content.strong]), content.text ? ` ${content.text}` : null]),
        actions.length ? el("div", { class: "note__actions" }, actions) : null
      ]),
      closeBtn
    ]);
    this.openKind = content.kind;
    this.onClose = content.onClose;
    this.host.replaceChildren(this.node);
  }

  /** The kind of note on show, or null when there is none. */
  get kind(): NoteKind | null { return this.openKind; }

  close(): void {
    if (!this.node) return;
    this.node.remove();
    this.node = null;
    this.openKind = null;
    const done = this.onClose;
    this.onClose = undefined;
    done?.();
  }
}
