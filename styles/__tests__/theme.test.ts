import type { Theme } from "@mui/material/styles";
import { createAppTheme, getDefaultTheme, getThemePalette } from "../theme";
import { DEFAULT_THEME_VARIANT } from "../themeInitScript";
import { useUiStore } from "@/store/uiStore";

describe("default theme", () => {
  it("is Curri dark for the registry, the first render and a fresh UI store", () => {
    expect(getDefaultTheme().id).toBe("dark");
    expect(DEFAULT_THEME_VARIANT).toBe("dark");
    expect(useUiStore.getInitialState().theme).toBe("dark");
  });

  it("is what the theme factory builds when no variant is given", () => {
    expect(createAppTheme().palette.background.default).toBe(
      getThemePalette("dark")?.background.default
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

describe("primary tint", () => {
  it.each(["light", "dark"] as const)("is a translucent primary on the theme palette (%s)", (variant) => {
    const { primary } = createAppTheme(variant).palette;

    expect(primary.soft).toMatch(/^rgba\(245, 158, 11, 0\.1[46]\)$/);
    expect(primary.line).toMatch(/^rgba\(/);
  });

  it("is on the status colours too", () => {
    const { success, error } = createAppTheme("dark").palette;

    expect(success.soft).toMatch(/^rgba\(/);
    expect(error.line).toMatch(/^rgba\(/);
  });
});

describe("MuiButton containedPrimary surfaces", () => {
  it.each(["one-light", "zen", "blue-orange-light"])(
    "fade to and hover on primary.light when the label is dark ink (%s)",
    (variant) => {
      const theme = createAppTheme(variant);
      const styles = containedPrimary(theme);

      expect(String(styles.background)).toContain(theme.palette.primary.light);
      expect(String(styles.background)).not.toContain(theme.palette.primary.dark);
      expect((styles["&:hover"] as { background: string }).background).toBe(theme.palette.primary.light);
    }
  );
});

describe("accent text", () => {
  it("is the light amber in Curri dark and a darkened amber in Curri light", () => {
    expect(createAppTheme("dark").palette.primary.text).toBe("#f7b955");
    expect(createAppTheme("light").palette.primary.text).toMatch(/^rgb\(/);
  });
});

describe("secondary", () => {
  it.each(["light", "dark", "dracula"])("is the main colour, so no off-palette colour shows (%s)", (variant) => {
    const { primary, secondary } = createAppTheme(variant).palette;

    expect(secondary.main).toBe(primary.main);
    expect(secondary.contrastText).toBe(primary.contrastText);
    // The PaletteColor roles every colour carries are on it too.
    expect(secondary.soft).toBe(primary.soft);
    expect(secondary.line).toBe(primary.line);
    expect(secondary.text).toBe(primary.text);
  });
});

describe("design tokens", () => {
  it("are on the theme", () => {
    const { tokens } = createAppTheme("dark");

    expect(tokens.radius).toEqual({ sm: 6, md: 10, lg: 14, xl: 18, pill: 999 });
    expect(tokens.shadow.lg).toContain("rgba(0, 0, 0");
    expect(createAppTheme("light").tokens.shadow.lg).toContain("rgba(17, 22, 29");
  });

  it("set the body font and the display font on h1 to h3", () => {
    const { typography, tokens } = createAppTheme("dark");

    expect(typography.fontFamily).toBe(tokens.font.body);
    expect(tokens.font.body).toContain("var(--font-geist-sans)");
    expect(tokens.font.mono).toContain("var(--font-geist-mono)");
    for (const variant of ["h1", "h2", "h3"] as const) {
      expect(typography[variant].fontFamily).toBe(tokens.font.display);
    }
    expect(typography.h4.fontFamily).toBe(tokens.font.body);
  });
});

describe("keyboard focus on buttons", () => {
  /** The root override of `component` in `theme`, applied to it. */
  const root = (theme: Theme, component: "MuiButton" | "MuiIconButton") => {
    const override = theme.components?.[component]?.styleOverrides?.root;
    if (typeof override !== "function") throw new Error(`${component} root is not a function override`);
    return override({ theme } as never) as Record<string, unknown>;
  };

  it.each([
    ["dark", "MuiButton"],
    ["dark", "MuiIconButton"],
    ["light", "MuiButton"],
    ["light", "MuiIconButton"],
  ] as const)("draws the primary ring on a keyboard-focused button (%s, %s)", (variant, component) => {
    const theme = createAppTheme(variant);

    expect(root(theme, component)["&.Mui-focusVisible"]).toEqual({
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: 2,
    });
  });
});

describe("MuiOutlinedInput", () => {
  it.each(["light", "dark"] as const)("rounds every outlined input to the input radius (%s)", (variant) => {
    const theme = createAppTheme(variant);

    expect(theme.components?.MuiOutlinedInput?.styleOverrides?.root).toEqual({
      borderRadius: `${theme.tokens.radius.sm}px`,
    });
  });
});
