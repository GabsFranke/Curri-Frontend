/**
 * ThemeRegistry renders the page on the server in the default theme, and
 * applies a stored theme after hydration without a mismatch, on app routes.
 * The public site always keeps Curri dark.
 */

import React, { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot, type Root } from "react-dom/client";
import { useTheme } from "@mui/material/styles";
import ThemeRegistry from "../ThemeRegistry";
import { useUiStore } from "@/store/uiStore";
import { DEFAULT_THEME_VARIANT, UI_STORAGE_KEY } from "@/styles/themeInitScript";

// The default theme (Curri dark) is a dark one; "light" is a stored non-default theme.

let mockPathname = "/dashboard";
jest.mock("next/navigation", () => ({ usePathname: () => mockPathname }));

const storeTheme = (theme: string) =>
  localStorage.setItem(UI_STORAGE_KEY, JSON.stringify({ state: { theme }, version: 0 }));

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
  mockPathname = "/dashboard";
  useUiStore.setState({ theme: DEFAULT_THEME_VARIANT });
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
    expect(html).toContain('data-mode="dark"');
  });

  it("hydrates with the default theme, then applies the stored one and shows the page", async () => {
    localStorage.setItem(
      UI_STORAGE_KEY,
      JSON.stringify({ state: { theme: "light" }, version: 0 })
    );
    // As the head script leaves it for a stored non-default theme.
    document.documentElement.style.visibility = "hidden";
    const serverHtml = renderToString(app);
    expect(serverHtml).toContain('data-mode="dark"');

    const recoverable = await hydrate(serverHtml);

    expect(recoverable).not.toHaveBeenCalled();
    expect(container.querySelector("h1")).toHaveAttribute("data-mode", "light");
    expect(useUiStore.getState().theme).toBe("light");
    expect(document.documentElement.style.visibility).toBe("");
  });

  it.each(["/", "/pricing", "/jobs", "/blog/a-post"])(
    "keeps Curri dark on the public page %s whatever theme is stored",
    async (path) => {
      mockPathname = path;
      storeTheme("light");
      const serverHtml = renderToString(app);

      const recoverable = await hydrate(serverHtml);

      expect(recoverable).not.toHaveBeenCalled();
      expect(container.querySelector("h1")).toHaveAttribute("data-mode", "dark");
      expect(useUiStore.getState().theme).toBe("light");
    }
  );

  it("uses the stored theme on /dev too", async () => {
    mockPathname = "/dev/ui";
    storeTheme("light");

    await hydrate(renderToString(app));

    expect(container.querySelector("h1")).toHaveAttribute("data-mode", "light");
  });

  it("keeps the default theme when none is stored", async () => {
    const recoverable = await hydrate(renderToString(app));

    expect(recoverable).not.toHaveBeenCalled();
    expect(container.querySelector("h1")).toHaveAttribute("data-mode", "dark");
  });
});
