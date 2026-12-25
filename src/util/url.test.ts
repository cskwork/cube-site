import { describe, it, expect } from "vitest";
import { hostOf, normalizeUrl, readableUrl, shortUrl } from "./url";

describe("util/url normalizeUrl", () => {
  it("adds https to a bare host", () => {
    expect(normalizeUrl("example.com")).toBe("https://example.com/");
    expect(normalizeUrl("  wikipedia.org/wiki/Cube ")).toBe("https://wikipedia.org/wiki/Cube");
  });
  it("keeps explicit http(s) URLs", () => {
    expect(normalizeUrl("http://localhost:5173/x")).toBe("http://localhost:5173/x");
  });
  it("rejects empty, non-web schemes and hostless input", () => {
    expect(normalizeUrl("")).toBeNull();
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("data:text/html,hi")).toBeNull();
    expect(normalizeUrl("hello")).toBeNull();
  });

  it("takes a bare host with a port", () => {
    expect(normalizeUrl("example.com:8080/a")).toBe("https://example.com:8080/a");
  });
  it("shows Korean paths readably and never shows an address that would open something else", () => {
    const wiki = normalizeUrl("https://ko.wikipedia.org/wiki/큐브")!;
    expect(wiki).toContain("%ED%81%90");
    expect(readableUrl(wiki)).toBe("https://ko.wikipedia.org/wiki/큐브");
    expect(normalizeUrl(readableUrl(wiki))).toBe(wiki);
    expect(readableUrl("https://a.kr/%2525")).toBe("https://a.kr/%2525");
    expect(readableUrl("https://a.kr/%ED")).toBe("https://a.kr/%ED");
  });
  it("shows the bare host", () => {
    expect(hostOf("https://www.example.com/path")).toBe("example.com");
    expect(hostOf("not a url")).toBe("not a url");
  });
});

describe("util/url shortUrl", () => {
  it("drops what nobody types and still leads to the same place", () => {
    expect(shortUrl("https://www.youtube.com/")).toBe("www.youtube.com");
    expect(shortUrl("https://a.kr/b/")).toBe("a.kr/b/");
    expect(shortUrl("http://a.kr/")).toBe("http://a.kr/");
    expect(shortUrl("https://ko.wikipedia.org/wiki/%EB%A3%A8")).toBe("ko.wikipedia.org/wiki/루");
  });
});
