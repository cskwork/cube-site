/**
 * Sites people ask for by name. Answers three questions without a server: which
 * address a name means, whether that site can open inside the cube at all, and
 * how its card looks. A browser cannot tell a refused site from an open one, so
 * the refusals below were checked in Chromium and WebKit on 2026-12-25.
 */

import { hostOf, normalizeUrl } from "../util/url";
import type { AppState, LiveMode } from "./state";

export type SiteMotif = "play" | "comic" | "photo" | "chat" | "music" | "search" | "shop" | "book" | "game" | "paint" | "globe" | "pin" | "code" | "pencil";

export interface Site {
  name: string;
  url: string;
  color: string;
  motif: SiteMotif;
  /** Other words people type for it. */
  aliases?: string[];
  /** Further hosts of the same site. */
  hosts?: string[];
  /** The site refuses to open inside another page, so the cube carries its card. */
  blocked?: true;
}

export const SITES: readonly Site[] = [
  { name: "카카오페이지", url: "https://page.kakao.com/", color: "#2b2b33", motif: "comic", aliases: ["카카페", "웹툰", "웹소설"] },
  { name: "네이버 블로그", url: "https://m.blog.naver.com/", color: "#03a94d", motif: "pencil", aliases: ["블로그"], hosts: ["blog.naver.com"] },
  { name: "멜론", url: "https://www.melon.com/", color: "#00a83a", motif: "music", aliases: ["음악", "노래"] },
  { name: "무신사", url: "https://www.musinsa.com/", color: "#17171b", motif: "shop", aliases: ["옷", "쇼핑"] },
  { name: "공룡 게임", url: "https://chromedino.com/", color: "#5f6688", motif: "game", aliases: ["게임", "공룡"] },
  { name: "엔트리", url: "https://playentry.org/", color: "#1689fc", motif: "code", aliases: ["코딩"] },
  { name: "지구 바람 지도", url: "https://earth.nullschool.net/", color: "#154a8a", motif: "globe", aliases: ["지구", "날씨", "바람"] },
  { name: "위키백과", url: "https://ko.wikipedia.org/", color: "#3b4252", motif: "book", aliases: ["위키", "wikipedia"] },
  { name: "지니", url: "https://www.genie.co.kr/", color: "#0b8fd6", motif: "music", aliases: ["지니뮤직"] },
  { name: "다음", url: "https://www.daum.net/", color: "#3c5bff", motif: "search" },
  { name: "마켓컬리", url: "https://www.kurly.com/", color: "#5f0080", motif: "shop", aliases: ["컬리"] },
  { name: "엑스칼리드로", url: "https://excalidraw.com/", color: "#6965db", motif: "paint", aliases: ["그림", "그림판"] },

  { name: "유튜브", url: "https://www.youtube.com/", color: "#e6002e", motif: "play", hosts: ["youtu.be", "music.youtube.com"], blocked: true },
  { name: "네이버 웹툰", url: "https://comic.naver.com/", color: "#00a847", motif: "comic", aliases: ["웹툰"], blocked: true },
  { name: "네이버", url: "https://www.naver.com/", color: "#03a94d", motif: "search", blocked: true },
  { name: "네이버 카페", url: "https://cafe.naver.com/", color: "#03a94d", motif: "chat", aliases: ["카페"], blocked: true },
  { name: "네이버 지도", url: "https://map.naver.com/", color: "#03a94d", motif: "pin", aliases: ["지도"], blocked: true },
  { name: "치지직", url: "https://chzzk.naver.com/", color: "#14151a", motif: "play", blocked: true },
  { name: "인스타그램", url: "https://www.instagram.com/", color: "#d62976", motif: "photo", aliases: ["인스타"], blocked: true },
  { name: "틱톡", url: "https://www.tiktok.com/", color: "#14151a", motif: "play", blocked: true },
  { name: "스레드", url: "https://www.threads.com/", color: "#14151a", motif: "chat", hosts: ["threads.net"], blocked: true },
  { name: "엑스", url: "https://x.com/", color: "#14151a", motif: "chat", aliases: ["트위터", "x"], hosts: ["twitter.com"], blocked: true },
  { name: "페이스북", url: "https://www.facebook.com/", color: "#0f66e0", motif: "chat", aliases: ["페북"], blocked: true },
  { name: "디스코드", url: "https://discord.com/", color: "#5865f2", motif: "chat", blocked: true },
  { name: "구글", url: "https://www.google.com/", color: "#2f6fe0", motif: "search", blocked: true },
  { name: "넷플릭스", url: "https://www.netflix.com/", color: "#c8102e", motif: "play", aliases: ["넷플"], blocked: true },
  { name: "트위치", url: "https://www.twitch.tv/", color: "#7d3cf0", motif: "play", blocked: true },
  { name: "스포티파이", url: "https://open.spotify.com/", color: "#12873a", motif: "music", aliases: ["spotify"], hosts: ["spotify.com"], blocked: true },
  { name: "애플 뮤직", url: "https://music.apple.com/", color: "#e0243f", motif: "music", blocked: true },
  { name: "사운드클라우드", url: "https://soundcloud.com/", color: "#d94a00", motif: "music", blocked: true },
  { name: "핀터레스트", url: "https://www.pinterest.com/", color: "#c8102e", motif: "photo", hosts: ["kr.pinterest.com"], blocked: true },
  { name: "WEBTOON", url: "https://www.webtoons.com/", color: "#00a847", motif: "comic", blocked: true },
  { name: "나무위키", url: "https://namu.wiki/", color: "#00806f", motif: "book", blocked: true },
  { name: "당근", url: "https://www.daangn.com/", color: "#d9590a", motif: "shop", aliases: ["당근마켓"], blocked: true },
  { name: "스크래치", url: "https://scratch.mit.edu/", color: "#c96a00", motif: "code", blocked: true },
  { name: "노션", url: "https://www.notion.so/", color: "#2b2b33", motif: "pencil", hosts: ["notion.com"], blocked: true },
  { name: "피그마", url: "https://www.figma.com/", color: "#7a3ff2", motif: "paint", blocked: true },
  { name: "비핸스", url: "https://www.behance.net/", color: "#0b57f0", motif: "paint", blocked: true },
  { name: "드리블", url: "https://dribbble.com/", color: "#c22d6b", motif: "paint", blocked: true },
  { name: "깃허브", url: "https://github.com/", color: "#24292f", motif: "code", blocked: true }
];

/** Offered before anything is typed: these open inside the cube. */
export const OPEN_SITES: readonly Site[] = SITES.filter((s) => !s.blocked).slice(0, 8);

const bareHost = (host: string): string => host.replace(/^(?:www|m)\./, "");
const BY_HOST = new Map(SITES.flatMap((s) => [new URL(s.url).hostname, ...(s.hosts ?? [])].map((h) => [bareHost(h), s] as const)));

export function siteOf(url: string): Site | undefined {
  return BY_HOST.get(bareHost(hostOf(url)));
}

/** True when the site is known to refuse opening inside another page. Its own embed addresses still work. */
export function isBlocked(url: string): boolean {
  if (!siteOf(url)?.blocked) return false;
  return !/^\/(?:embed|plugins|maps\/embed)(?:[/?]|$)/.test(new URL(url).pathname);
}

const plain = (text: string): string => text.toLowerCase().replace(/\s+/g, "");
/** The word in the middle of the address: "youtube" in www.youtube.com. */
const wordOf = (site: Site): string => bareHost(new URL(site.url).hostname).split(".")[0];
const wordsOf = (site: Site): string[] => [site.name, wordOf(site), ...(site.aliases ?? [])].map(plain);

/** The site a typed name means; its own name wins over a nickname shared with another. */
export function siteByName(typed: string): Site | undefined {
  const q = plain(typed);
  if (!q) return undefined;
  return SITES.find((s) => plain(s.name) === q) ?? SITES.find((s) => wordsOf(s).includes(q));
}

/** The address to open for what was typed: a site's name, its bare host, or any address. */
export function addressFor(typed: string): string | null {
  const url = normalizeUrl(typed);
  const known = siteByName(typed) ?? (url && new URL(url).pathname === "/" && !new URL(url).search ? siteOf(url) : undefined);
  // The listed address: some sites reach it from the bare host over http, which the cube may not load.
  return known?.url ?? url;
}

/** Sites whose name contains what has been typed so far. */
export function suggestSites(typed: string, limit = 6): Site[] {
  const q = plain(typed);
  if (!q) return [];
  return SITES.filter((s) => wordsOf(s).some((w) => w.includes(q)) || bareHost(new URL(s.url).hostname).startsWith(q)).slice(0, limit);
}

/** What the live face shows: a site that refuses the cube is always a card, also in links made earlier. */
export function shownMode(s: Pick<AppState, "liveMode" | "targetUrl">): LiveMode {
  return s.liveMode === "iframe" && isBlocked(s.targetUrl) ? "card" : s.liveMode;
}

/** True when the live site would lie over text or stickers on its face. */
export function siteHidesDecoration(s: AppState): boolean {
  const face = s.faces[s.liveFace];
  return shownMode(s) !== "card" && (face.stickers.length > 0 || Boolean(face.imprint));
}

const CARD_COLORS = ["#2340ff", "#0f7a6c", "#b3305f", "#7a3ff2", "#b0500a", "#1f6fb2", "#3f7d20", "#4a4f78"];
/** Addresses where the first word is the page's own name. */
const HOSTED = /\.(?:github\.io|vercel\.app|netlify\.app|pages\.dev|web\.app|tistory\.com|notion\.site)$/;

export interface SiteCard { name: string; color: string; motif: SiteMotif }

/** Name, colour and picture for the card. An unlisted site keeps one colour of its own. */
export function siteCard(url: string): SiteCard {
  const site = siteOf(url);
  if (site) return site;
  const host = hostOf(url);
  let sum = 0;
  for (const c of host) sum = (sum * 31 + c.charCodeAt(0)) >>> 0;
  return { name: nameFromHost(host), color: CARD_COLORS[sum % CARD_COLORS.length], motif: "globe" };
}

function nameFromHost(host: string): string {
  const labels = host.split(".");
  if (labels.length < 2 || HOSTED.test(host)) return labels[0];
  const suffix = /^(?:co|or|go|ac|ne|re|com|org|net|gov|edu)$/.test(labels.at(-2)!) && labels.at(-1)!.length === 2 ? 2 : 1;
  return labels.at(-1 - suffix) ?? labels[0];
}
