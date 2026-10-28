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
