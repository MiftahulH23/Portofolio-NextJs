import { act, fireEvent, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useKeyboardInput } from "./useKeyboardInput";

const fresh = () => ({ gas: false, brake: false, left: false, right: false, boost: false });

describe("useKeyboardInput", () => {
  it("maps WASD, arrows and Shift", () => {
    const input = fresh();
    renderHook(() => useKeyboardInput(input, { onBell: vi.fn(), onEscape: vi.fn() }, true));
    fireEvent.keyDown(window, { code: "KeyW" });
    fireEvent.keyDown(window, { code: "ArrowLeft" });
    fireEvent.keyDown(window, { code: "ShiftLeft" });
    expect(input).toEqual({ gas: true, brake: false, left: true, right: false, boost: true });
    fireEvent.keyUp(window, { code: "KeyW" });
    expect(input.gas).toBe(false);
  });

  it("releases everything on blur and when the tab is hidden", () => {
    const input = fresh();
    renderHook(() => useKeyboardInput(input, { onBell: vi.fn(), onEscape: vi.fn() }, true));
    fireEvent.keyDown(window, { code: "KeyW" });
    act(() => {
      window.dispatchEvent(new Event("blur"));
    });
    expect(input.gas).toBe(false);
    fireEvent.keyDown(window, { code: "KeyD" });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(input.right).toBe(false);
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
  });

  it("Space rings the bell, Escape closes, and nothing happens when disabled", () => {
    const input = fresh();
    const onBell = vi.fn(), onEscape = vi.fn();
    const { rerender } = renderHook(({ on }) => useKeyboardInput(input, { onBell, onEscape }, on), { initialProps: { on: true } });
    fireEvent.keyDown(window, { code: "Space" });
    fireEvent.keyDown(window, { code: "Escape" });
    expect(onBell).toHaveBeenCalledOnce();
    expect(onEscape).toHaveBeenCalledOnce();
    rerender({ on: false });
    fireEvent.keyDown(window, { code: "KeyW" });
    expect(input.gas).toBe(false);
  });

  it("Space on a focused button presses the button instead of the bell", () => {
    const onBell = vi.fn(), button = document.createElement("button");
    renderHook(() => useKeyboardInput(fresh(), { onBell, onEscape: vi.fn() }, true));
    document.body.append(button);
    const e = new KeyboardEvent("keydown", { code: "Space", bubbles: true, cancelable: true });
    button.dispatchEvent(e);
    expect(onBell).not.toHaveBeenCalled();
    expect(e.defaultPrevented).toBe(false);
    button.remove();
  });

  it("leaves the browser's own shortcuts alone", () => {
    const input = fresh();
    renderHook(() => useKeyboardInput(input, { onBell: vi.fn(), onEscape: vi.fn() }, true));
    for (const init of [{ code: "ArrowLeft", altKey: true }, { code: "KeyD", ctrlKey: true }, { code: "KeyS", metaKey: true }]) expect(fireEvent.keyDown(window, init)).toBe(true);
    expect(input).toEqual(fresh());
    // On a Mac the end of a key held together with Cmd is never reported.
    fireEvent.keyDown(window, { code: "KeyW" });
    fireEvent.keyDown(window, { code: "MetaLeft", metaKey: true });
    expect(input.gas).toBe(false);
  });

  it("leaves the arrows to a choice or a text to scroll, but not the letters", () => {
    const input = fresh(), radio = document.createElement("input"), text = document.createElement("div");
    radio.type = "radio";
    text.dataset.scrolls = "";
    renderHook(() => useKeyboardInput(input, { onBell: vi.fn(), onEscape: vi.fn() }, true));
    for (const el of [radio, text]) {
      document.body.append(el);
      expect(fireEvent.keyDown(el, { code: "ArrowDown" })).toBe(true);
      expect(input.brake).toBe(false);
      fireEvent.keyDown(el, { code: "KeyW" });
      expect(input.gas).toBe(true);
      fireEvent.keyUp(el, { code: "KeyW" });
      el.remove();
    }
  });
});

describe("F", () => {
  it("gets off or on once per press, and not with the browser's shortcuts", () => {
    const onMount = vi.fn();
    renderHook(() => useKeyboardInput(fresh(), { onBell: vi.fn(), onEscape: vi.fn(), onMount }, true));
    fireEvent.keyDown(window, { code: "KeyF" });
    fireEvent.keyDown(window, { code: "KeyF", repeat: true });
    fireEvent.keyDown(window, { code: "KeyF", ctrlKey: true });
    expect(onMount).toHaveBeenCalledOnce();
  });
});
