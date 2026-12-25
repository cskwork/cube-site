/**
 * The address strip: which site is on the cube. Takes an address or a site's
 * name, and offers sites that open inside the cube while the field is in use.
 */

import { addressFor, isBlocked, OPEN_SITES, siteCard, suggestSites, type Site } from "../app/sites";
import { onChange, type Store } from "../app/state";
import type { ViewController } from "../app/viewController";
import type { SceneHandles } from "../dice/scene";
import { el, on } from "../util/dom";
import { normalizeUrl, shortUrl } from "../util/url";
import { icon } from "./icons";
import { toast } from "./toast";

export interface AddressStripDeps {
  store: Store;
  scene: SceneHandles;
  view: ViewController;
  /** Call when an address was entered by hand, so a site that stays blank gets help. */
  siteEntered: () => void;
}

export function createAddressStrip({ store, scene, view, siteEntered }: AddressStripDeps): HTMLElement {
  const shown = (): string => shortUrl(store.get().targetUrl);
  const input = el("input", {
    type: "text",
    id: "site-url",
    class: "address__input",
    autocomplete: "off",
    autocapitalize: "none",
    autocorrect: "off",
    spellcheck: "false",
    enterkeyhint: "go",
    placeholder: "사이트 이름이나 주소",
    value: shown(),
    "aria-describedby": "site-url-msg"
  });
  const message = el("p", { id: "site-url-msg", class: "address__msg", role: "alert" });
  const open = el("a", {
    class: "address__tool",
    target: "_blank",
    rel: "noopener noreferrer",
    href: store.get().targetUrl,
    "aria-label": "이 사이트를 새 탭에서 열기",
    title: "새 탭에서 열기"
  }, [icon("external", 18)]);
  const clear = el("button", { type: "button", class: "address__tool", "aria-label": "주소 지우기", hidden: true }, [icon("close", 18)]);
  // novalidate: this field also accepts names, which are no addresses.
  const form = el("form", { class: "address", novalidate: true, "aria-label": "큐브에 띄울 사이트" }, [
    el("label", { class: "address__label", for: "site-url" }, [
      icon("live", 18), el("span", { class: "sr-only" }, ["큐브에 띄울 사이트 이름이나 주소"])
    ]),
    input,
    clear,
    open,
    el("button", { type: "submit", class: "key key--ink" }, ["띄우기"])
  ]);
  const listTitle = el("p", { class: "site-menu__title" });
  const list = el("div", { class: "site-menu__list" });
  const menu = el("div", { class: "site-menu", role: "group", "aria-label": "추천 사이트", hidden: true }, [listTitle, list]);
  const bar = el("div", { class: "viewfinder-bar" }, [form, el("div", { class: "address-drop" }, [message, menu])]);

  const setError = (text: string): void => {
    message.textContent = text;
    if (text) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  };

  // ---------- suggestions ----------
  function syncMenu(typed: string): void {
    const found = suggestSites(typed);
    const looksTyped = typed.includes(".") || typed.includes("/");
    const sites = found.length ? found : looksTyped ? [] : OPEN_SITES;
    listTitle.textContent = found.length ? "이 사이트인가요?" : "큐브에 바로 뜨는 사이트";
    list.replaceChildren(...sites.map(siteChip));
    menu.hidden = sites.length === 0;
  }
  function siteChip(site: Site): HTMLElement {
    const dot = el("span", { class: "site-chip__icon", "aria-hidden": "true" }, [icon(site.motif, 16)]);
    dot.style.backgroundColor = site.color;
    const chip = el("button", { type: "button", class: "site-chip" }, [
      dot, el("span", {}, [site.name]), site.blocked ? el("span", { class: "site-chip__note" }, ["카드"]) : null
    ]);
    on(chip, "click", () => show(site.url));
    return chip;
  }
  function setEditing(editing: boolean): void {
    clear.hidden = !editing;
    open.hidden = editing;
    if (editing) syncMenu("");
    else menu.hidden = true;
  }

  // ---------- opening a site ----------
  function show(url: string): void {
    setError("");
    input.value = shortUrl(url);
    input.blur(); // closes the phone keyboard so the cube is visible
    setEditing(false);
    const s = store.get();
    // Older links store the address as it was typed ("https://example.com"), so compare like with like.
    const same = url === normalizeUrl(s.targetUrl);
    if (!same || s.liveMode !== "iframe") {
      store.update((st) => ({ ...st, targetUrl: same ? st.targetUrl : url, liveMode: "iframe" }));
    } else {
      if (!isBlocked(url)) scene.setTargetUrl(url); // same address again means "reload it"
      view.showSite();
    }
    if (isBlocked(url)) toast(`${siteCard(url).name}: 큐브에 띄우는 걸 막아 둔 사이트라 카드로 만들었어요.`);
    siteEntered();
  }

  on(form, "submit", (ev) => {
    ev.preventDefault();
    const url = addressFor(input.value);
    if (url) { show(url); return; }
    input.focus();
    input.select(); // the next key replaces what did not work
    syncMenu("");
    setError(input.value.trim() ? "이름으로 찾지 못했어요. 주소를 적어 주세요. 예: comic.naver.com" : "사이트 이름이나 주소를 적어 주세요.");
  });

  // ---------- editing ----------
  // A tap puts the caret where the finger was, after focus: select again on that first click,
  // or the new address lands in the middle of the old one (WebKit). On a touch screen a second
  // tap before typing means the same; holding the finger down still places the caret.
  let justFocused = false;
  on(input, "focus", () => {
    justFocused = true;
    input.select();
    setEditing(true);
  });
  on(input, "click", () => {
    // WebKit still reports the old selection here and moves the caret afterwards, so wait one turn.
    if (justFocused) setTimeout(() => input.select());
    if (!matchMedia("(pointer: coarse)").matches) justFocused = false;
  });
  on(input, "input", () => {
    justFocused = false;
    setError("");
    syncMenu(input.value);
  });
  on(clear, "click", () => {
    input.value = "";
    setError("");
    syncMenu("");
    input.focus();
  });
  on(bar, "keydown", (ev) => {
    if ((ev as KeyboardEvent).key !== "Escape") return;
    input.value = shown();
    input.blur();
    setError("");
    setEditing(false);
  });
  // Pressing a suggestion must not take the focus first: the list would close under the finger.
  for (const node of [menu, clear]) on(node, "mousedown", (ev) => ev.preventDefault());
  on(bar, "focusout", (ev) => {
    if (bar.contains((ev as FocusEvent).relatedTarget as Node | null)) return;
    // Leaving after a mistake: show the site that is really on the cube.
    if (!input.value.trim() || message.textContent) { input.value = shown(); setError(""); }
    setEditing(false);
  });
  onChange(store, (s) => s.targetUrl, (url) => {
    input.value = shortUrl(url);
    open.href = url;
    setError("");
  });

  return bar;
}
