import { beforeEach, describe, expect, it } from "vitest";
import { rememberUnsavedLink, restoreUnsavedLink } from "./unsavedLink";

describe("share/unsavedLink", () => {
  beforeEach(() => { sessionStorage.clear(); history.replaceState(null, "", "#old"); });

  it("brings back the newer link once when the same address reopens", () => {
    rememberUnsavedLink("#old", "#new");
    restoreUnsavedLink();
    expect(location.hash).toBe("#new");
    history.replaceState(null, "", "#old");
    restoreUnsavedLink();
    expect(location.hash).toBe("#old");
  });

  it("leaves a different address alone", () => {
    rememberUnsavedLink("#other", "#new");
    restoreUnsavedLink();
    expect(location.hash).toBe("#old");
  });
});
