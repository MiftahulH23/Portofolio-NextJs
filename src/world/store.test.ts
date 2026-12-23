import { afterEach, describe, expect, it, vi } from "vitest";
import { createWorldStore } from "./store";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("world store", () => {
  it("opens the card on every entry but counts a visit once", () => {
    const s = createWorldStore();
    s.enterGate("profile");
    s.closeCard();
    s.enterGate("profile");
    expect(s.getState()).toMatchObject({ card: "profile", visited: ["profile"] });
  });

  it("tells its listeners only of real changes", () => {
    const s = createWorldStore(), fn = vi.fn();
    s.subscribe(fn);
    s.enterGate("skills");
    s.enterGate("skills");
    s.closeCard();
    s.closeCard();
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("remembers that sound is off", () => {
    createWorldStore().toggleMute();
    expect(createWorldStore().getState().muted).toBe(true);
  });

  it("storage throws: mute still toggles in memory", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const s = createWorldStore();
    expect(s.getState().muted).toBe(false);
    expect(() => s.toggleMute()).not.toThrow();
    expect(s.getState().muted).toBe(true);
  });

  it("reset clears progress", () => {
    const s = createWorldStore();
    s.enterGate("skills");
    s.reset();
    expect(s.getState()).toMatchObject({ visited: [], card: null });
  });
});
