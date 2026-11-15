"use client";

import { useEffect, useId, useState, type MouseEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useUser } from "@auth0/nextjs-auth0";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Typography from "@mui/material/Typography";
import type { PopoverOrigin } from "@mui/material/Popover";
import type { SxProps, Theme } from "@mui/material/styles";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import LanguageIcon from "@mui/icons-material/Language";
import { usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { useLanguageSwitch } from "@/hooks/useLanguageSwitch";
import { nativeName } from "@/lib/i18n/languages";
import { localePath } from "@/lib/i18n/seo";
import { focusRing } from "./constants";

type Variant = "footer" | "bar" | "row";

/** Where each variant's menu opens: up from the footer, down from the top bar and the phone menu's row. */
const ORIGINS: Record<Variant, { anchor: PopoverOrigin; transform: PopoverOrigin }> = {
  footer: { anchor: { vertical: "top", horizontal: "left" }, transform: { vertical: "bottom", horizontal: "left" } },
  bar: { anchor: { vertical: "bottom", horizontal: "right" }, transform: { vertical: "top", horizontal: "right" } },
  row: { anchor: { vertical: "bottom", horizontal: "left" }, transform: { vertical: "top", horizontal: "left" } },
};

const BUTTON_SX: Record<Variant, SxProps<Theme>> = {
  footer: { color: "text.secondary", mt: 1, ml: -1 },
  // As tall as the bar's other buttons, coloured like its links.
  bar: (theme) => ({
    height: 38,
    px: 1.25,
    minWidth: 0,
    flex: "none",
    color: "text.secondary",
    fontWeight: 500,
    "&:hover": { color: "text.primary", bgcolor: "background.alternate" },
    "& .MuiButton-startIcon": { mr: 0.75 },
    "&:focus-visible": focusRing(theme),
  }),
  // A row of the phone menu: its full width, its text weight.
  row: { width: "100%", justifyContent: "flex-start", py: 1.5, px: 0, color: "text.primary", fontWeight: 500, typography: "body1" },
};

/**
 * The language menu: the live locales by native name, each a link to the page being read in that locale,
 * query string kept. Signed in, a choice is saved as the account's language before the page loads, since
 * the dashboard follows it. Its button: the language's name in the footer (`footer`), its code in the top bar
 * (`bar`), a full-width row in the phone menu (`row`). Nothing while only one locale is live.
 */
export default function LanguageMenu({ variant = "footer" }: { variant?: Variant }) {
  const locale = useLocale();
  const t = useTranslations("common");
  const { user, isLoading } = useUser();
  const signedIn = Boolean(user);
  const { switchTo, failed, clearFailure } = useLanguageSwitch(signedIn);
  // A choice made before the session is known waits for it: someone signed in has it saved first.
  const [waiting, setWaiting] = useState<string | null>(null);
  // Without the locale prefix, which each link adds for its own locale.
  const pathname = usePathname();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  // Read when the menu opens, so it follows the filters of the page it opens on.
  const [search, setSearch] = useState("");
  const buttonId = useId();
  const menuId = useId();

  useEffect(() => {
    if (waiting === null || isLoading) return;
    setWaiting(null);
    void switchTo(waiting);
  }, [waiting, isLoading, switchTo]);

  if (routing.locales.length < 2) return null;

  const open = (event: MouseEvent<HTMLElement>) => {
    clearFailure();
    setSearch(window.location.search);
    setAnchor(event.currentTarget);
  };
  const close = () => setAnchor(null);

  const choose = (event: MouseEvent<HTMLElement>, code: string) => {
    if (code === locale) {
      event.preventDefault();
      close();
    } else if (isLoading) {
      event.preventDefault();
      setWaiting(code);
    } else if (signedIn) {
      // The link would load the page before the account's language is saved.
      event.preventDefault();
      void switchTo(code);
    }
  };

  const bar = variant === "bar";
  const { anchor: anchorOrigin, transform: transformOrigin } = ORIGINS[variant];

  return (
    <>
      <Button
        id={buttonId}
        color="inherit"
        size={variant === "footer" ? "small" : "medium"}
        startIcon={<LanguageIcon fontSize={bar ? "small" : undefined} />}
        endIcon={bar ? undefined : <ExpandMoreIcon />}
        // The bar shows only the code ("ES"): the name says which language it is.
        aria-label={bar ? t("languageMenu.label", { language: nativeName(locale), code: locale.toUpperCase() }) : undefined}
        aria-haspopup="true"
        aria-expanded={Boolean(anchor)}
        aria-controls={anchor ? menuId : undefined}
        onClick={open}
        sx={BUTTON_SX[variant]}
      >
        {bar ? locale.toUpperCase() : nativeName(locale)}
      </Button>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={anchorOrigin}
        transformOrigin={transformOrigin}
        slotProps={{ list: { "aria-labelledby": buttonId }, paper: { sx: { ...(bar && { mt: 0.75 }) } } }}
      >
        {routing.locales.map((code) => (
          <MenuItem
            key={code}
            // A plain link, a full load in the other language: the default language's URL has no prefix,
            // where next-intl's Link with a locale would link to /en/... and rely on a redirect.
            component="a"
            href={`${localePath(code, pathname)}${search}`}
            lang={code}
            hrefLang={code}
            selected={code === locale}
            onClick={(event: MouseEvent<HTMLElement>) => choose(event, code)}
            sx={(theme) => ({ typography: "body2", minHeight: 36, mx: 0.75, px: 1.25, borderRadius: `${theme.tokens.radius.sm}px` })}
          >
            {nativeName(code)}
          </MenuItem>
        ))}
        {failed && (
          <Box component="li" role="none" sx={{ px: 2, pt: 1, pb: 0.5, maxWidth: 260 }}>
            <Typography role="alert" variant="caption" component="p" sx={{ color: "error.main" }}>
              {t("languageMenu.saveFailed")}
            </Typography>
          </Box>
        )}
      </Menu>
    </>
  );
}
