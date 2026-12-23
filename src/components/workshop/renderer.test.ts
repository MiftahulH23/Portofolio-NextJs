import { expect, test, vi } from "vitest";
import { rendererFor } from "./renderer";

test("a browser that refuses a 3D context is reported instead of leaving the visitor waiting", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const onFail = vi.fn(), canvas = document.createElement("canvas");
  canvas.getContext = () => null;
  void rendererFor(onFail)({ canvas });
  expect(onFail).toHaveBeenCalledOnce();
  vi.restoreAllMocks();
});
