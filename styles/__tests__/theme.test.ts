import type { Theme } from "@mui/material/styles";
import { createAppTheme, getDefaultTheme, getThemePalette } from "../theme";
import { DEFAULT_THEME_VARIANT } from "../themeInitScript";
import { useUiStore } from "@/store/uiStore";

describe("default theme", () => {
  it("is GitHub Dark for the registry, the first render and a fresh UI store", () => {
    expect(getDefaultTheme().id).toBe("github-dark");
    expect(DEFAULT_THEME_VARIANT).toBe("github-dark");
    expect(useUiStore.getInitialState().theme).toBe("github-dark");
  });

  it("is what the theme factory builds when no variant is given", () => {
    expect(createAppTheme().palette.background.default).toBe(
      getThemePalette("github-dark")?.background.default
    );
  });
});

/** The containedPrimary override of a theme variant, applied to that theme. */
const containedPrimary = (theme: Theme) => {
  const override = theme.components?.MuiButton?.styleOverrides?.containedPrimary;
  if (typeof override !== "function") throw new Error("containedPrimary is not a function override");
  return override({ theme } as never) as Record<string, unknown>;
};

describe("MuiButton containedPrimary", () => {
  it.each(["light", "dark"] as const)("drops the gradient, lift and shadow on a disabled button (%s)", (variant) => {
    const theme = createAppTheme(variant);
    const styles = containedPrimary(theme);

    expect(String(styles.background)).toContain("linear-gradient");
    // The hover rule cannot bring the gradient back: the disabled rule also covers hover.
    expect(styles["&.Mui-disabled, &.Mui-disabled:hover"]).toEqual({
      background: theme.palette.action.disabledBackground,
      color: theme.palette.action.disabled,
      boxShadow: "none",
      transform: "none",
    });
  });
});
