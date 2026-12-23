import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useDisposeOnChange } from "./useDisposeOnChange";

it("disposes the previous set on change and the last set on unmount", () => {
  const a = [{ dispose: vi.fn() }], b = [{ dispose: vi.fn() }];
  const { rerender, unmount } = renderHook(({ items }) => useDisposeOnChange(items), { initialProps: { items: a } });
  rerender({ items: b });
  expect(a[0].dispose).toHaveBeenCalledOnce();
  expect(b[0].dispose).not.toHaveBeenCalled();
  unmount();
  expect(b[0].dispose).toHaveBeenCalledOnce();
});
