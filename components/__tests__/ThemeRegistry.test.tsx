/**
 * ThemeRegistry renders the page on the server in the default theme, and
 * applies a stored theme after hydration without a mismatch.
 */

import React, { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { useTheme } from "@mui/material/styles";
import ThemeRegistry from "../ThemeRegistry";
import { useUiStore } from "@/store/uiStore";
import { UI_STORAGE_KEY } from "@/styles/themeInitScript";

function Page() {
  const theme = useTheme();
  return <h1 data-mode={theme.palette.mode}>Real page content</h1>;
}

const app = (
  <ThemeRegistry>
    <Page />
  </ThemeRegistry>
);

let root: Root | null = null;
let container: HTMLElement;

beforeEach(() => {
  useUiStore.setState({ theme: "light" });
  localStorage.clear();
  document.documentElement.removeAttribute("style");
  container = document.createElement("div");
  document.body.appendChild(container);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container.remove();
});

/** Hydrates the server HTML; returns the recoverable (mismatch) errors. */
async function hydrate(serverHtml: string) {
  container.innerHTML = serverHtml;
  const recoverable = jest.fn();
  await act(async () => {
    root = hydrateRoot(container, app, { onRecoverableError: recoverable });
  });
  return recoverable;
}

describe("ThemeRegistry", () => {
  it("renders the page in the server HTML", () => {
    const html = renderToString(app);

    expect(html).toContain("Real page content");
    expect(html).toContain('data-mode="light"');
  });

  it("hydrates with the default theme, then applies the stored one and shows the page", async () => {
    localStorage.setItem(
      UI_STORAGE_KEY,
      JSON.stringify({ state: { theme: "dark" }, version: 0 })
    );
    // As the head script leaves it for a stored non-default theme.
    document.documentElement.style.visibility = "hidden";
    const serverHtml = renderToString(app);
    expect(serverHtml).toContain('data-mode="light"');

    const recoverable = await hydrate(serverHtml);

    expect(recoverable).not.toHaveBeenCalled();
    expect(container.querySelector("h1")).toHaveAttribute("data-mode", "dark");
    expect(useUiStore.getState().theme).toBe("dark");
    expect(document.documentElement.style.visibility).toBe("");
  });

  it("keeps the default theme when none is stored", async () => {
    const recoverable = await hydrate(renderToString(app));

    expect(recoverable).not.toHaveBeenCalled();
    expect(container.querySelector("h1")).toHaveAttribute("data-mode", "light");
  });
});
