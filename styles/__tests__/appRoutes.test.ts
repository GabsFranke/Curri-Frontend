/**
 * App routes use the user's theme; every other route is the public site.
 */

import { isAppRoute, PUBLIC_THEME_VARIANT } from "../appRoutes";
import { DEFAULT_THEME_VARIANT } from "../themeInitScript";

describe("isAppRoute", () => {
  it.each(["/dashboard", "/dashboard/", "/dashboard/cvs/1", "/dev", "/dev/ui"])("%s is an app route", (path) => {
    expect(isAppRoute(path)).toBe(true);
  });

  it.each(["/", "/pricing", "/jobs", "/blog/a-post", "/dashboards", "/developers", "/features/dev"])(
    "%s is a public page",
    (path) => {
      expect(isAppRoute(path)).toBe(false);
    }
  );

  it("treats an unknown path as public", () => {
    expect(isAppRoute(null)).toBe(false);
    expect(isAppRoute(undefined)).toBe(false);
  });
});

describe("PUBLIC_THEME_VARIANT", () => {
  it("is Curri dark, the theme of the server HTML, so a public page never flashes another", () => {
    expect(PUBLIC_THEME_VARIANT).toBe("dark");
    expect(PUBLIC_THEME_VARIANT).toBe(DEFAULT_THEME_VARIANT);
  });
});
