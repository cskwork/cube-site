/** Shown instead of a blank page when the 3D view cannot start, usually because WebGL is off. */

import { loadFromStorage } from "../app/state";
import { hashToState } from "../share/hash";
import { el, on } from "../util/dom";
import { hostOf } from "../util/url";

export function showStartFailure(root: HTMLElement): void {
  const cube = hashToState(location.hash) ?? loadFromStorage();
  const retry = el("button", { type: "button", class: "key key--lemon" }, ["다시 시도"]);
  on(retry, "click", () => location.reload());
  root.replaceChildren(el("main", { class: "start-failure" }, [
    el("h1", { class: "brand" }, ["Cube Site"]),
    el("p", {}, [el("strong", {}, ["이 브라우저에서 3D 화면을 켜지 못했어요."])]),
    el("p", {}, ["브라우저 설정에서 하드웨어 가속(WebGL)을 켜거나 다른 브라우저로 열어 주세요. 꾸민 큐브는 지워지지 않아요."]),
    el("div", { class: "row" }, [
      retry,
      cube ? el("a", { class: "key", href: cube.targetUrl, target: "_blank", rel: "noopener noreferrer" }, [`${hostOf(cube.targetUrl)} 열기`]) : null
    ])
  ]));
}
