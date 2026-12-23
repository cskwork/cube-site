/** 보관함: keep the current cube, open, rename or remove kept ones. */

import type { History } from "../app/history";
import { defaultCubeName, NAME_MAX_CHARS, SHELF_LIMIT, type SavedCube, type Shelf } from "../app/shelf";
import type { AppState, Store } from "../app/state";
import { el, on } from "../util/dom";
import { drawCubeThumb } from "./cubeThumb";
import { section } from "./fields";
import { icon } from "./icons";
import { toast } from "./toast";

export interface ShelfDeps {
  store: Store;
  shelf: Shelf;
  history?: History;
}

/** Puts a cube on the stage. The one it replaces comes back with undo. */
export function openCube({ store, history }: Omit<ShelfDeps, "shelf">, state: AppState, message: string): void {
  if (!history) store.set(state);
  const restore = history?.replace(state);
  toast(message, "ok", restore && { label: "되돌리기", run: restore });
}

/** Keeps the current cube and reports the outcome. */
export function keepCube({ store, shelf }: ShelfDeps, name = ""): boolean {
  const result = shelf.keep(store.get(), name);
  if (result.ok) {
    toast(result.already ? `이미 보관한 큐브예요: ${result.cube.name}` : "보관함에 넣었어요.");
    return true;
  }
  toast(result.reason === "full"
    ? `보관함에는 ${SHELF_LIMIT}개까지 담을 수 있어요. 안 쓰는 큐브를 지워 주세요.`
    : "보관하지 못했어요. 브라우저 저장 공간이 막혀 있거나 가득 찼어요. 공유 링크를 복사해 두세요.", "warn");
  return false;
}

/** Returns a function that refreshes the list after the shelf or the cube on the stage changes. */
export function renderShelf(body: HTMLElement, deps: ShelfDeps): () => void {
  const { store, shelf } = deps;
  const name = el("input", {
    type: "text", class: "input input--wide", maxlength: NAME_MAX_CHARS, "aria-label": "보관할 이름", autocomplete: "off"
  });
  const form = el("form", { class: "keep-form" }, [
    name,
    el("button", { type: "submit", class: "key key--ink" }, [icon("shelf", 18), el("span", {}, ["보관하기"])])
  ]);
  on(form, "submit", (ev) => {
    ev.preventDefault();
    if (keepCube(deps, name.value)) name.value = "";
  });

  const list = el("ul", { class: "shelf-list" });
  const empty = el("p", { class: "hint" }, [
    "아직 보관한 큐브가 없어요. 보관해 두면 새로 꾸미거나 받은 링크를 열어도 언제든 다시 꺼낼 수 있어요."
  ]);
  let renaming: string | null = null;
  let shown = "";

  function sync(): void {
    name.placeholder = defaultCubeName(store.get());
    const cubes = shelf.list();
    const onStage = shelf.find(store.get())?.id;
    const key = JSON.stringify([cubes.map((c) => [c.id, c.name]), onStage, renaming]);
    if (key === shown) return;
    shown = key;
    empty.hidden = cubes.length > 0;
    list.hidden = cubes.length === 0;
    list.replaceChildren(...cubes.map((c) => card(c, c.id === onStage)));
  }

  function setRenaming(id: string | null, focusId?: string): void {
    renaming = id;
    sync();
    const target = id ? list.querySelector<HTMLInputElement>(".shelf-card__rename input")
      : list.querySelector<HTMLElement>(`[data-rename="${CSS.escape(focusId ?? "")}"]`);
    target?.focus();
    if (target instanceof HTMLInputElement) target.select();
  }

  function card(cube: SavedCube, isOnStage: boolean): HTMLElement {
    const open = el("button", {
      type: "button", class: "shelf-card__open", "aria-label": `${cube.name} 꺼내기`, "aria-current": isOnStage ? "true" : undefined
    }, [thumbOf(cube)]);
    on(open, "click", () => {
      if (isOnStage) toast("지금 보고 있는 큐브예요.");
      else openCube(deps, cube.state, `꺼냈어요: ${cube.name}`);
    });
    return el("li", { class: "shelf-card" }, [open, renaming === cube.id ? renameForm(cube) : caption(cube)]);
  }

  function caption(cube: SavedCube): HTMLElement {
    const rename = el("button", {
      type: "button", class: "shelf-card__tool", "data-rename": cube.id, "aria-label": `${cube.name} 이름 바꾸기`, title: "이름 바꾸기"
    }, [icon("pencil", 16)]);
    on(rename, "click", () => setRenaming(cube.id));
    const remove = el("button", {
      type: "button", class: "shelf-card__tool", "aria-label": `${cube.name} 지우기`, title: "지우기"
    }, [icon("trash", 16)]);
    on(remove, "click", () => {
      const restore = shelf.remove(cube.id);
      if (!restore) { toast("지우지 못했어요. 브라우저 저장 공간을 확인해 주세요.", "warn"); return; }
      name.focus({ preventScroll: true });
      toast(`지웠어요: ${cube.name}`, "ok", {
        label: "되돌리기",
        run: () => { if (!restore()) toast("되돌리지 못했어요.", "warn"); }
      });
    });
    return el("div", { class: "shelf-card__caption" }, [
      el("div", { class: "shelf-card__text" }, [
        el("span", { class: "shelf-card__name" }, [cube.name]),
        el("time", { class: "shelf-card__date", datetime: new Date(cube.savedAt).toISOString() }, [
          new Date(cube.savedAt).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })
        ])
      ]),
      rename, remove
    ]);
  }

  function renameForm(cube: SavedCube): HTMLElement {
    const input = el("input", {
      type: "text", class: "input input--wide", maxlength: NAME_MAX_CHARS, value: cube.name, "aria-label": `${cube.name}의 새 이름`
    });
    const f = el("form", { class: "shelf-card__rename" }, [
      input,
      el("button", { type: "submit", class: "shelf-card__tool", "aria-label": "이름 저장" }, [icon("check", 18)])
    ]);
    on(f, "submit", (ev) => {
      ev.preventDefault();
      const next = input.value;
      if (next.trim() && !shelf.rename(cube.id, next)) toast("이름을 바꾸지 못했어요.", "warn");
      setRenaming(null, cube.id);
    });
    on(input, "keydown", (ev) => {
      if ((ev as KeyboardEvent).key === "Escape") setRenaming(null, cube.id);
    });
    return f;
  }

  body.append(
    section("지금 큐브 보관하기", [
      form,
      el("p", { class: "hint" }, ["보관함은 이 브라우저에만 있어요. 다른 기기로 옮기려면 공유 링크를 써요."])
    ]),
    section("보관한 큐브", [empty, list])
  );
  sync();
  return sync;
}

/** Pictures are drawn once per saved cube; a kept cube never changes its design. */
const thumbs = new Map<string, HTMLCanvasElement>();

function thumbOf(cube: SavedCube): HTMLCanvasElement {
  let thumb = thumbs.get(cube.id);
  if (!thumb) thumbs.set(cube.id, (thumb = drawCubeThumb(cube.state)));
  return thumb;
}
