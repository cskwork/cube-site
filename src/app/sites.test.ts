import { describe, expect, it } from "vitest";
import { hashToState } from "../share/hash";
import { OLD_LINK } from "../share/oldLink.fixture";
import { addressFor, isBlocked, OPEN_SITES, shownMode, siteByName, siteCard, siteHidesDecoration, SITES, suggestSites } from "./sites";
import { defaultState, updateFace } from "./state";

describe("app/sites", () => {
  it("finds a site by name, nickname or the word in its address", () => {
    expect(siteByName("네이버웹툰")?.url).toBe("https://comic.naver.com/");
    expect(siteByName(" YouTube ")?.name).toBe("유튜브");
    expect(siteByName("인스타")?.name).toBe("인스타그램");
    expect(siteByName("우리 반 홈페이지")).toBeUndefined();
    expect(siteByName("")).toBeUndefined();
  });

  it("opens the listed address for a bare host, and any other address as typed", () => {
    expect(addressFor("melon.com")).toBe("https://www.melon.com/");
    expect(addressFor("멜론")).toBe("https://www.melon.com/");
    expect(addressFor("melon.com/chart/index.htm")).toBe("https://melon.com/chart/index.htm");
    expect(addressFor("example.com")).toBe("https://example.com/");
    expect(addressFor("우리 반")).toBeNull();
  });

  it("knows which addresses refuse the cube", () => {
    for (const url of ["https://www.youtube.com/watch?v=a", "https://youtu.be/a", "https://m.youtube.com/", "https://comic.naver.com/webtoon", "https://twitter.com/a"]) {
      expect(isBlocked(url), url).toBe(true);
    }
    for (const url of ["https://www.youtube.com/embed/a", "https://m.blog.naver.com/", "https://notyoutube.com/", "https://youtube.com.evil.kr/", "https://ko.wikipedia.org/"]) {
      expect(isBlocked(url), url).toBe(false);
    }
  });

  it("only offers sites that open, and has one entry per host", () => {
    expect(OPEN_SITES.some((s) => s.blocked)).toBe(false);
    const hosts = SITES.map((s) => new URL(s.url).hostname);
    expect(new Set(hosts).size).toBe(hosts.length);
    expect(suggestSites("웹툰").map((s) => s.name)).toEqual(expect.arrayContaining(["카카오페이지", "네이버 웹툰"]));
  });

  it("shows a refused site as a card without changing the cube, and leaves other modes alone", () => {
    const s = { ...defaultState(), targetUrl: "https://www.youtube.com/" };
    expect(shownMode(s)).toBe("card");
    expect(s.liveMode).toBe("iframe");
    expect(shownMode(defaultState())).toBe("iframe");
    expect(shownMode({ ...s, liveMode: "html-canvas" })).toBe("html-canvas");
  });

  it("tells when the site would cover text or stickers", () => {
    const imprint = { text: "Hi", color: "#0e1330", glow: 0, size: 64, fontFamily: "serif" };
    const front = updateFace(defaultState(), 4, (f) => ({ ...f, imprint }));
    expect(siteHidesDecoration(defaultState())).toBe(false);
    expect(siteHidesDecoration(front)).toBe(true);
    expect(siteHidesDecoration({ ...front, liveFace: 0 })).toBe(false);
    expect(siteHidesDecoration({ ...front, targetUrl: "https://youtube.com/" })).toBe(false);
    expect(hashToState(OLD_LINK)).not.toBeNull();
  });

  it("names the card of an unlisted site after its address", () => {
    expect(siteCard("https://www.example.co.kr/a").name).toBe("example");
    expect(siteCard("https://docs.python.org/3/").name).toBe("python");
    expect(siteCard("https://someone.github.io/x").name).toBe("someone");
    expect(siteCard("http://localhost:3000/").name).toBe("localhost");
    expect(siteCard("https://a.kr/")).toEqual(siteCard("https://a.kr/other"));
  });
});
