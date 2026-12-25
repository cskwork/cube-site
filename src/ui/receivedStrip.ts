/**
 * The strip above the step tabs while a received cube is around. It sits beside
 * the cube instead of on it, and always holds the way on: make your own, go back
 * to your own, or see the received one again.
 */

import { el, on } from "../util/dom";
import { icon } from "./icons";

export interface ReceivedView {
  strong: string;
  text?: string;
  actions: { label: string; run: () => void }[];
}

export class ReceivedStrip {
  readonly root = el("div", { class: "received", role: "status", hidden: true });

  show(view: ReceivedView | null): void {
    this.root.hidden = view === null;
    if (!view) return;
    this.root.replaceChildren(
      el("span", { class: "received__icon", "aria-hidden": "true" }, [icon("link", 18)]),
      el("p", { class: "received__text" }, [
        el("strong", {}, [view.strong]), view.text ? el("span", {}, [view.text]) : null
      ]),
      el("div", { class: "received__actions" }, view.actions.map(({ label, run }) => {
        const b = el("button", { type: "button", class: "key key--ink" }, [label]);
        on(b, "click", run);
        return b;
      }))
    );
  }
}
