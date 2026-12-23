import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { beforeEach, expect, test, vi } from "vitest";
import { LanguageProvider } from "@/context/LanguageContext";
import { renderWithLanguage } from "@/test/render";

const env = vi.hoisted(() => ({ webgl: true, reduce: false }));
vi.mock("@/hooks/useWebGLSupport", () => ({ useWebGLSupport: () => env.webgl }));
vi.mock("@/hooks/usePrefersReducedMotion", () => ({ usePrefersReducedMotion: () => env.reduce }));

import { Opening } from "./Opening";

beforeEach(() => Object.assign(env, { webgl: true, reduce: false }));
const compact = () => screen.getByRole("link", { name: "Open the compact version" });
const start = () => screen.getByRole("button", { name: "Start riding" });

test("says whose site it is and offers both ways in, riding first", async () => {
  const onStart = vi.fn();
  renderWithLanguage(<Opening phase="intro" onStart={onStart} />);
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Miftahul Huda");
  expect(compact()).toHaveAttribute("href", "/ringkas");
  expect(start().compareDocumentPosition(compact()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  await userEvent.click(start());
  expect(onStart).toHaveBeenCalledOnce();
});

test("with reduced motion the compact version comes first", () => {
  env.reduce = true;
  renderWithLanguage(<Opening phase="intro" onStart={() => {}} />);
  expect(screen.getByText(/Reduced motion is enabled/)).toBeInTheDocument();
  expect(compact().compareDocumentPosition(start()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test("without 3D graphics only the compact version is left", () => {
  env.webgl = false;
  renderWithLanguage(<Opening phase="intro" onStart={() => {}} />);
  expect(screen.getByText(/does not support 3D graphics/)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Start riding" })).toBeNull();
  expect(compact()).toBeInTheDocument();
});

test("while loading the button waits, and a failure is told with a way to try again", () => {
  const { unmount } = renderWithLanguage(<Opening phase="loading" onStart={() => {}} />);
  expect(screen.getByRole("button", { name: "Loading the island…" })).toBeDisabled();
  unmount();
  renderWithLanguage(<Opening phase="failed" onStart={() => {}} />);
  expect(screen.getByRole("alert")).toHaveTextContent("The island couldn't load.");
  expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
  expect(compact()).toBeInTheDocument();
});

test("the language can be switched before the ride", async () => {
  renderWithLanguage(<Opening phase="intro" onStart={() => {}} />);
  await userEvent.click(screen.getByRole("button", { name: "Switch language to Indonesian" }));
  expect(screen.getByRole("button", { name: "Mulai bersepeda" })).toBeInTheDocument();
});

test("what the server draws is taken over without a mismatch", async () => {
  const tree = <LanguageProvider><Opening phase="intro" onStart={() => {}} /></LanguageProvider>, box = document.createElement("div"), errors: unknown[] = [];
  box.innerHTML = renderToString(tree);
  document.body.append(box);
  await act(async () => void hydrateRoot(box, tree, { onRecoverableError: (e) => errors.push(e) }));
  expect(errors).toEqual([]);
  box.remove();
});
