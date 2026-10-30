/**
 * The UI store's persisted theme loads only when ThemeRegistry rehydrates it
 * after mount, so the first client render matches the server HTML.
 */

import { DEFAULT_THEME_VARIANT, UI_STORAGE_KEY } from "@/styles/themeInitScript";

type UiStore = typeof import("../uiStore").useUiStore;

/** A new store instance, as on a page load. */
function loadStore(): UiStore {
  let store: UiStore | undefined;
  jest.isolateModules(() => {
    store = jest.requireActual<typeof import("../uiStore")>("../uiStore").useUiStore;
  });
  return store!;
}

const storeTheme = (theme: string) =>
  localStorage.setItem(UI_STORAGE_KEY, JSON.stringify({ state: { theme }, version: 0 }));

const storedTheme = () => JSON.parse(localStorage.getItem(UI_STORAGE_KEY) ?? "null")?.state?.theme;

beforeEach(() => {
  localStorage.clear();
});

describe("uiStore theme persistence", () => {
  it("starts with the default theme and loads the stored one on rehydrate", () => {
    storeTheme("dracula");
    const store = loadStore();

    expect(store.getState().theme).toBe(DEFAULT_THEME_VARIANT);

    store.persist.rehydrate();
    expect(store.getState().theme).toBe("dracula");
  });

  it("keeps the stored theme when the store changes before it loads", () => {
    storeTheme("dracula");
    const store = loadStore();

    store.getState().showSnackbar("Saved");
    expect(storedTheme()).toBe("dracula");

    store.persist.rehydrate();
    expect(store.getState().theme).toBe("dracula");
  });

  it("saves a theme change once loaded", () => {
    const store = loadStore();
    store.persist.rehydrate();

    store.getState().setTheme("monokai");

    expect(storedTheme()).toBe("monokai");
  });

  it("never saves the default theme implicitly", () => {
    const store = loadStore();
    store.persist.rehydrate();

    store.getState().showSnackbar("Saved");

    expect(storedTheme()).toBeUndefined();
    expect(store.getState().explicitTheme).toBe(false);
  });

  it("saves the default theme when the user picks it", () => {
    const store = loadStore();
    store.persist.rehydrate();

    store.getState().setTheme(DEFAULT_THEME_VARIANT);

    expect(storedTheme()).toBe(DEFAULT_THEME_VARIANT);
  });

  it("keeps a theme saved before the explicit rule, through later store changes", () => {
    storeTheme("light");
    const store = loadStore();
    store.persist.rehydrate();

    store.getState().showSnackbar("Saved");

    expect(store.getState().theme).toBe("light");
    expect(store.getState().explicitTheme).toBe(true);
    expect(storedTheme()).toBe("light");
  });

  it("saves a theme change when the stored value cannot be parsed, and keeps it on reload", () => {
    localStorage.setItem(UI_STORAGE_KEY, "{oops");
    const store = loadStore();
    store.persist.rehydrate();

    expect(store.getState().theme).toBe(DEFAULT_THEME_VARIANT);
    expect(store.persist.hasHydrated()).toBe(true);

    store.getState().setTheme("dark");
    expect(storedTheme()).toBe("dark");

    store.persist.rehydrate();
    expect(store.getState().theme).toBe("dark");
  });
});

describe("uiStore theme across tabs", () => {
  it("keeps a theme picked in another tab when this tab saves later", () => {
    const tabB = loadStore();
    tabB.persist.rehydrate();
    const tabA = loadStore();
    tabA.persist.rehydrate();

    tabA.getState().setTheme("monokai");
    tabB.getState().setChatDrawerOpen(true);

    expect(storedTheme()).toBe("monokai");
  });

  it("does not rewrite what this tab last synced, so a stale theme cannot overwrite a newer one", () => {
    const tabB = loadStore();
    tabB.persist.rehydrate();
    const tabA = loadStore();
    tabA.persist.rehydrate();

    tabA.getState().setTheme("monokai");
    tabB.getState().setTheme("dark");
    tabA.getState().setChatDrawerOpen(true);

    expect(storedTheme()).toBe("dark");
  });

  it("still saves a theme picked in this tab over one from another tab", () => {
    const tabB = loadStore();
    tabB.persist.rehydrate();
    const tabA = loadStore();
    tabA.persist.rehydrate();

    tabA.getState().setTheme("monokai");
    tabB.getState().setTheme(DEFAULT_THEME_VARIANT);

    expect(storedTheme()).toBe(DEFAULT_THEME_VARIANT);
  });
});

describe("uiStore chat open state per route", () => {
  it("takes each route's default until the user changes it", () => {
    const store = loadStore();

    store.getState().setChatRoute("cvs-workspace", true);
    expect(store.getState().isChatDrawerOpen).toBe(true);

    store.getState().setChatRoute("jobs", false);
    expect(store.getState().isChatDrawerOpen).toBe(false);
  });

  it("remembers the user's choice per route for the session", () => {
    const store = loadStore();

    store.getState().setChatRoute("jobs", false);
    store.getState().setChatDrawerOpen(true);
    store.getState().setChatRoute("cvs-workspace", true);
    store.getState().setChatDrawerOpen(false);

    store.getState().setChatRoute("jobs", false);
    expect(store.getState().isChatDrawerOpen).toBe(true);
    store.getState().setChatRoute("cvs-workspace", true);
    expect(store.getState().isChatDrawerOpen).toBe(false);
    store.getState().setChatRoute("profile", false);
    expect(store.getState().isChatDrawerOpen).toBe(false);
  });

  it("keeps a chat opened on purpose open on a route with no choice, and remembers it there", () => {
    const store = loadStore();

    store.getState().setChatRoute("jobs", false);
    store.getState().setChatDrawerOpen(true);
    store.getState().setChatRoute("cvs-workspace", false);

    expect(store.getState().isChatDrawerOpen).toBe(true);
    expect(store.getState().chatOpenByRoute["cvs-workspace"]).toBe(true);
  });

  it("closes a chat that was only open by a route's default when the next route has no choice", () => {
    const store = loadStore();

    store.getState().setChatRoute("cvs-workspace", true);
    store.getState().setChatRoute("jobs", false);

    expect(store.getState().isChatDrawerOpen).toBe(false);
  });

  it("does not carry an open chat over a route the user closed it on", () => {
    const store = loadStore();

    store.getState().setChatRoute("jobs", false);
    store.getState().setChatDrawerOpen(true);
    store.getState().setChatRoute("billing", false);
    store.getState().setChatDrawerOpen(false);
    store.getState().setChatRoute("profile", false);

    expect(store.getState().isChatDrawerOpen).toBe(false);
  });

  it("never saves the per-route choices", () => {
    const store = loadStore();
    store.persist.rehydrate();

    store.getState().setChatRoute("jobs", false);
    store.getState().setChatDrawerOpen(true);

    expect(localStorage.getItem(UI_STORAGE_KEY) ?? "").not.toContain("chatOpenByRoute");
  });
});
