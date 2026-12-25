/** 공유: 네컷 print, the share link, and help. */

import { onChange, type Store } from "../app/state";
import { detectMode } from "../htmlCanvas/adapter";
import { buildShareUrl } from "../share/hash";
import { el, on } from "../util/dom";
import { section } from "./fields";
import { icon } from "./icons";
import { HTML_IN_CANVAS_DOCS } from "./messages";
import { createPrintSection, type PrintDeps } from "./printPanel";
import { copyShareLink } from "./shareActions";

/** Returns a function that brings the shown link up to date after an edit. */
export function renderShare(body: HTMLElement, store: Store, print?: PrintDeps): () => void {
  if (print) body.append(createPrintSection(store, print));

  const link = el("output", { class: "share-link", "aria-label": "공유 링크" }, [buildShareUrl(store.get())]);
  const copyBtn = el("button", { type: "button", class: "key" }, [icon("link", 18), el("span", {}, ["링크 복사"])]);
  on(copyBtn, "click", () => void copyShareLink(store));

  body.append(
    section("공유 링크", [
      el("p", { class: "hint" }, ["꾸민 큐브와 사이트 주소가 링크 하나에 다 담겨요. 받은 사람도 똑같은 큐브를 봐요."]),
      link,
      copyBtn
    ]),
    section("도움말", [
      el("ul", { class: "help-list" }, [
        el("li", {}, ["큐브 아래의 사이트를 누르면 진짜 웹페이지가 떠요. 클릭, 스크롤, 입력이 모두 돼요."]),
        el("li", {}, ["화면 띄우기를 막아 둔 사이트는 카드로 나와요. 카드를 누르면 새 탭에서 열려요."]),
        el("li", {}, ["빈 곳을 드래그하거나, 큐브를 누른 뒤 화살표 키로 돌려요."]),
        el("li", {}, ["면을 누르면 그 면을 꾸미고, 스티커나 글자를 끌면 옮겨져요."]),
        el("li", {}, ["마우스 오른쪽 버튼으로 누른 자리에는 ✨ 스티커가 붙어요."]),
        el("li", {}, [
          el("span", { class: "kbd" }, ["Ctrl/⌘ Z"]), "로 되돌리고, ",
          el("span", { class: "kbd" }, ["Shift+Ctrl/⌘ Z"]), "로 다시 해요."
        ])
      ])
    ]),
    developerSection(store)
  );
  return () => { link.textContent = buildShareUrl(store.get()); };
}

/** The experimental live face: for people who came for the technique, out of the way of everyone else. */
function developerSection(store: Store): HTMLElement {
  const native = detectMode() === "native";
  const toggle = el("button", { type: "button", class: "key", disabled: !native }, ["이 브라우저에서는 꺼져 있어요"]);
  const sync = (): void => {
    if (native) toggle.textContent = store.get().liveMode === "html-canvas" ? "HTML-in-Canvas 끄기" : "HTML-in-Canvas로 보기";
  };
  on(toggle, "click", () => store.update((s) => ({ ...s, liveMode: s.liveMode === "html-canvas" ? "iframe" : "html-canvas" })));
  onChange(store, (s) => s.liveMode, sync);
  sync();
  return section("개발자용 실험", [
    el("p", { class: "hint" }, [
      "HTML-in-Canvas는 웹 화면을 큐브 면에 직접 그리는 Chrome 실험 기능이에요. ",
      el("a", { href: HTML_IN_CANVAS_DOCS, target: "_blank", rel: "noopener noreferrer" }, ["자세히 보기"])
    ]),
    toggle
  ]);
}
