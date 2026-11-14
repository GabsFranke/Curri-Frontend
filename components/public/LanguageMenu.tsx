"use client";

import { useId, useState, type MouseEvent } from "react";
import { useLocale } from "next-intl";
import Button from "@mui/material/Button";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import LanguageIcon from "@mui/icons-material/Language";
import { usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { localePath } from "@/lib/i18n/seo";

/** Each locale in its own language. */
const NATIVE_NAMES: Record<string, string> = {
  en: "English",
  es: "Español",
  pt: "Português",
  fr: "Français",
  de: "Deutsch",
  it: "Italiano",
};

const nameOf = (locale: string) => NATIVE_NAMES[locale] ?? locale;

/**
 * The language menu of the public footer: the live locales by native name, each a link to the
 * page being read in that locale, query string kept. Nothing while only one locale is live.
 */
export default function LanguageMenu() {
  const locale = useLocale();
  // Without the locale prefix, which each link adds for its own locale.
  const pathname = usePathname();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  // Read when the menu opens, so it follows the filters of the page it opens on.
  const [search, setSearch] = useState("");
  const buttonId = useId();
  const menuId = useId();

  if (routing.locales.length < 2) return null;

  const open = (event: MouseEvent<HTMLElement>) => {
    setSearch(window.location.search);
    setAnchor(event.currentTarget);
  };
  const close = () => setAnchor(null);

  return (
    <>
      <Button
        id={buttonId}
        color="inherit"
        size="small"
        startIcon={<LanguageIcon />}
        endIcon={<ExpandMoreIcon />}
        aria-haspopup="true"
        aria-expanded={Boolean(anchor)}
        aria-controls={anchor ? menuId : undefined}
        onClick={open}
        sx={{ color: "text.secondary", mt: 1, ml: -1 }}
      >
        {nameOf(locale)}
      </Button>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{ list: { "aria-labelledby": buttonId } }}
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
            onClick={close}
            sx={(theme) => ({ typography: "body2", minHeight: 36, mx: 0.75, px: 1.25, borderRadius: `${theme.tokens.radius.sm}px` })}
          >
            {nameOf(code)}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
