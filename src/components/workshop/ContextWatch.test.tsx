import { render } from "@testing-library/react";
import { expect, test, vi } from "vitest";

const canvas = document.createElement("canvas");
vi.mock("@react-three/fiber", () => ({ useThree: (pick: (s: unknown) => unknown) => pick({ gl: { domElement: canvas } }) }));

import { ContextWatch } from "./ContextWatch";

test("reports a lost context only while its canvas is in use", () => {
  const onLost = vi.fn();
  const { unmount } = render(<ContextWatch onLost={onLost} />);
  canvas.dispatchEvent(new Event("webglcontextlost"));
  expect(onLost).toHaveBeenCalledOnce();
  unmount();
  // R3F forces a loss half a second after a canvas is removed.
  canvas.dispatchEvent(new Event("webglcontextlost"));
  expect(onLost).toHaveBeenCalledOnce();
});
