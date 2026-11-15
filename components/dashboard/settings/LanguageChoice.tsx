"use client";

import { useLocale, useTranslations } from "next-intl";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { visuallyHidden } from "@mui/utils";
import { routing } from "@/i18n/routing";
import { useLanguageSwitch } from "@/hooks/useLanguageSwitch";
import { nativeName } from "@/lib/i18n/languages";

/**
 * The Language setting: every live locale by its native name, as radio cards. Choosing one saves it as
 * the user's language, then loads this page in it. Nothing while only one locale is live.
 */
export default function LanguageChoice() {
  const t = useTranslations("app.settings.language");
  const locale = useLocale();
  // Settings is signed in: the choice is the account's.
  const { switchTo: choose, saving, failed } = useLanguageSwitch(true);

  if (routing.locales.length < 2) return null;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      {failed && <Alert severity="error">{t("saveFailed")}</Alert>}
      <Box
        role="radiogroup"
        aria-label={t("label")}
        sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 1 }}
      >
        {routing.locales.map((code) => {
          const checked = code === locale;
          return (
            <Box
              key={code}
              component="label"
              lang={code}
              sx={(theme) => ({
                display: "flex",
                alignItems: "center",
                p: 1.5,
                minWidth: 0,
                cursor: saving ? "default" : "pointer",
                borderRadius: `${theme.tokens.radius.md}px`,
                border: 1,
                borderColor: checked ? "primary.main" : "divider",
                boxShadow: checked ? `0 0 0 1px ${theme.palette.primary.main}` : "none",
                bgcolor: checked ? theme.palette.primary.soft : "transparent",
                transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                "&:hover": { borderColor: checked ? "primary.main" : "text.secondary" },
                "&:has(input:focus-visible)": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
              })}
            >
              <input
                type="radio"
                name="language"
                value={code}
                checked={checked}
                disabled={saving}
                onChange={() => choose(code)}
                style={visuallyHidden}
              />
              <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 0, overflowWrap: "anywhere" }}>
                {nativeName(code)}
              </Typography>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
