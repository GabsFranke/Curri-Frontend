/**
 * The inline <head> theme script: hides the page while a stored non-default
 * theme loads, so the server's default-theme HTML never shows in its place.
 */

import { useUiStore } from "@/store/uiStore";
import { getThemePalette } from "../themes/registry";
import {
  DEFAULT_THEME_VARIANT,
  revealThemedPage,
  THEME_REVEAL_TIMEOUT_MS,
  themeInitScript,
  UI_STORAGE_KEY,
} from "../themeInitScript";

const html = document.documentElement;

/** Runs the script as the browser does, before the page's own scripts. */
const runScript = () => new Function(themeInitScript)();

const storeTheme = (theme: unknown) =>
  localStorage.setItem(
    UI_STORAGE_KEY,
    JSON.stringify({ state: { theme }, version: 0 })
  );

/** A color as the DOM reports it once set on an element's style. */
const cssColor = (color: string) => {
  const probe = document.createElement("div");
  probe.style.backgroundColor = color;
  return probe.style.backgroundColor;
};

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  html.removeAttribute("style");
});

afterEach(() => {
  jest.useRealTimers();
});

describe("themeInitScript", () => {
  it("hides the page in the stored theme's background when it is not the default", () => {
    storeTheme("dracula");

    runScript();

    expect(html.style.visibility).toBe("hidden");
    expect(html.style.backgroundColor).toBe(
      cssColor(getThemePalette("dracula")!.background.default)
    );
  });

  it("reads the store's own persisted format", () => {
    useUiStore.persist.rehydrate();
    useUiStore.getState().setTheme("github-dark");

    runScript();

    expect(html.style.visibility).toBe("hidden");
  });

  it.each([
    ["no stored theme", () => undefined],
    ["the default theme", () => storeTheme(DEFAULT_THEME_VARIANT)],
    ["an unknown theme", () => storeTheme("no-such-theme")],
    ["unreadable storage", () => localStorage.setItem(UI_STORAGE_KEY, "{oops")],
  ])("leaves the page alone with %s", (_label, arrange) => {
    arrange();

    runScript();

    expect(html.getAttribute("style")).toBeNull();
  });

  it("shows the page on its own after the safety timeout", () => {
    storeTheme("dracula");
    runScript();

    jest.advanceTimersByTime(THEME_REVEAL_TIMEOUT_MS - 1);
    expect(html.style.visibility).toBe("hidden");

    jest.advanceTimersByTime(1);
    expect(html.style.visibility).toBe("");
    expect(html.style.backgroundColor).toBe("");
  });

  it("waits about 1.5 s at most", () => {
    expect(THEME_REVEAL_TIMEOUT_MS).toBe(1500);
  });
});

describe("revealThemedPage", () => {
  it("shows the page the script hid", () => {
    storeTheme("dracula");
    runScript();

    revealThemedPage();

    expect(html.style.visibility).toBe("");
    expect(html.style.backgroundColor).toBe("");
  });
});
