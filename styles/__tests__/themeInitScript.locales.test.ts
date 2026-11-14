/**
 * The inline theme script with two live locales (en, es): an app route is an app route under a
 * locale's prefix too, so the page is hidden for a stored theme there, and the default locale's
 * paths are read as they are.
 */

import { UI_STORAGE_KEY, themeInitScript } from "../themeInitScript";

jest.mock("@/i18n/routing", () => ({ routing: jest.requireActual("@/lib/i18n/__tests__/twoLocales.harness").twoLocaleRouting }));

const html = document.documentElement;
const runScript = () => new Function(themeInitScript)();

beforeEach(() => {
  html.removeAttribute("style");
  localStorage.setItem(UI_STORAGE_KEY, JSON.stringify({ state: { theme: "dracula" }, version: 0 }));
});

afterEach(() => {
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("themeInitScript with two locales", () => {
  it.each(["/dashboard", "/es/dashboard", "/es/dashboard/my-cvs", "/dev/ui", "/es/dev/ui"])(
    "hides the page on the app route %s",
    (path) => {
      window.history.replaceState(null, "", path);

      runScript();

      expect(html.style.visibility).toBe("hidden");
    }
  );

  it.each(["/", "/es", "/es/pricing", "/pricing", "/esdashboard", "/es-dashboard"])("leaves the public page %s alone", (path) => {
    window.history.replaceState(null, "", path);

    runScript();

    expect(html.style.visibility).toBe("");
  });
});
