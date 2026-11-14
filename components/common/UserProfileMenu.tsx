"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useUser } from "@auth0/nextjs-auth0";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Divider from "@mui/material/Divider";
import ListItemIcon from "@mui/material/ListItemIcon";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import type { PopoverActions, PopoverOrigin } from "@mui/material/Popover";
import { useTheme } from "@mui/material/styles";
import type { SxProps, Theme } from "@mui/material/styles";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckIcon from "@mui/icons-material/Check";
import LanguageIcon from "@mui/icons-material/Language";
import LogoutIcon from "@mui/icons-material/Logout";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import TuneIcon from "@mui/icons-material/Tune";
import { logInToDashboardHref } from "@/components/public";
import { SHELL_PATHS } from "@/components/dashboard/shell/shellRoutes";
import { routing } from "@/i18n/routing";
import { useLanguageSwitch } from "@/hooks/useLanguageSwitch";
import { formatCredit } from "@/lib/formatters";
import { nativeName } from "@/lib/i18n/languages";
import { clearSignedInStorage } from "@/lib/signedInStorage";
import { useBillingStore } from "@/store/billingStore";
import { useUiStore } from "@/store/uiStore";
import { categoryOf, themeMenuItems, themeName, type ThemeCategory } from "./ThemeMenuItems";

type MenuPlacement = "up" | "right" | "down";

/** What the menu shows: the account items, or the list Theme or Language turned it into. */
type View = "account" | "themes" | "languages";

interface UserProfileMenuProps {
  /** Where the menu opens from its trigger: above it, on its right, or under it. */
  menuPlacement?: MenuPlacement;
  sx?: SxProps<Theme>;
  /** Where Login goes when signed out; the visitor's dashboard by default. */
  loginHref?: string;
  /** Show the Theme item. Off on the public pages, which always use the default theme. */
  showTheme?: boolean;
}

const ORIGINS: Record<MenuPlacement, { anchor: PopoverOrigin; transform: PopoverOrigin; gap: object }> = {
  up: { anchor: { vertical: "top", horizontal: "left" }, transform: { vertical: "bottom", horizontal: "left" }, gap: { mt: -0.75 } },
  right: { anchor: { vertical: "bottom", horizontal: "right" }, transform: { vertical: "bottom", horizontal: "left" }, gap: { ml: 1 } },
  down: { anchor: { vertical: "bottom", horizontal: "right" }, transform: { vertical: "top", horizontal: "right" }, gap: { mt: 0.75 } },
};

const itemSx = (theme: Theme) => ({
  typography: "body2",
  minHeight: 36,
  mx: 0.75,
  px: 1.25,
  gap: 1.25,
  borderRadius: `${theme.tokens.radius.sm}px`,
  "& .MuiListItemIcon-root": { minWidth: 0, color: "text.secondary" },
});

/** The "who is signed in" header. `muiSkipListHighlight` keeps MenuList from making it the active item, so focus opens on Settings. */
const SignedInHeader = Object.assign(
  ({ children }: { children: React.ReactNode }) => (
    <Box component="li" role="none" sx={{ display: "flex", alignItems: "center", gap: 1.25, px: 2, pt: 0.75, pb: 1.25 }}>
      {children}
    </Box>
  ),
  { muiSkipListHighlight: true }
);

/**
 * The account menu: who is signed in, Settings, Billing (with the credit
 * balance), Theme (the menu turns into the list of themes, under a Back row),
 * Language (likewise; a choice is saved as the account's language, then the
 * page loads in it) and Log out. Its trigger is the avatar. Signed out, it is
 * a Login button.
 */
export default function UserProfileMenu({
  menuPlacement = "down",
  sx,
  loginHref,
  showTheme = true,
}: UserProfileMenuProps) {
  const { user, isLoading } = useUser();
  const locale = useLocale();
  const t = useTranslations("common");
  const muiTheme = useTheme();
  const balanceCents = useBillingStore((state) => state.balanceCents);
  const fetchBalance = useBillingStore((state) => state.fetchBalance);
  const currentTheme = useUiStore((state) => state.theme);
  const setTheme = useUiStore((state) => state.setTheme);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [view, setView] = useState<View>("account");
  const [expanded, setExpanded] = useState<ThemeCategory | null>(null);
  // Set when Back returns to the account view, so focus lands on the item it came from.
  const [returnedFrom, setReturnedFrom] = useState<View | null>(null);
  // The menu is only open for someone signed in: a language choice is the account's.
  const { switchTo, failed: languageFailed, clearFailure: clearLanguageFailure } = useLanguageSwitch(true);
  const popover = useRef<PopoverActions>(null);
  const menuId = useId();
  const triggerId = useId();
  const open = Boolean(anchor);

  // The balance in the menu is fresh each time it opens.
  useEffect(() => {
    if (open) fetchBalance();
  }, [open, fetchBalance]);

  // The menu changes height between its views and as a theme group slides open or shut: keep it on screen all along.
  useEffect(() => {
    const end = performance.now() + muiTheme.tokens.motion.slow;
    let frame = 0;
    const follow = () => {
      popover.current?.updatePosition();
      if (performance.now() < end) frame = requestAnimationFrame(follow);
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [view, expanded, muiTheme]);

  if (isLoading) {
    return <Skeleton variant="circular" width={32} height={32} sx={sx} />;
  }

  if (!user) {
    return (
      <Button variant="contained" color="primary" component="a" href={loginHref ?? logInToDashboardHref(locale)} sx={sx}>
        {t("profileMenu.logIn")}
      </Button>
    );
  }

  // Auth0 names an email sign-up by its email: its nickname (the part before the @) reads better there.
  const name = (user.name && !user.name.includes("@") ? user.name : user.nickname) || user.email || t("profileMenu.account");
  const email = user.email && user.email !== name ? user.email : null;
  const close = () => setAnchor(null);
  const showThemes = () => {
    setExpanded(categoryOf(currentTheme));
    setView("themes");
  };
  const showLanguages = () => {
    clearLanguageFailure();
    setView("languages");
  };
  const showAccount = () => {
    setReturnedFrom(view);
    setView("account");
  };
  const languages = routing.locales.length > 1;
  const { anchor: anchorOrigin, transform: transformOrigin, gap } = ORIGINS[menuPlacement];

  const avatar = (size: number) => (
    <Avatar src={user.picture || undefined} alt="" sx={{ width: size, height: size, typography: "caption", fontWeight: 600 }}>
      {name.charAt(0).toUpperCase()}
    </Avatar>
  );

  return (
    <>
      <ButtonBase
        id={triggerId}
        onClick={(event) => {
          setView("account");
          setReturnedFrom(null);
          setAnchor(event.currentTarget);
        }}
        aria-label={t("profileMenu.accountLabel", { name })}
        aria-haspopup="menu"
        aria-controls={open ? menuId : undefined}
        aria-expanded={open}
        sx={[
          (theme: Theme) => ({
            borderRadius: "50%",
            transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
          }),
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        {avatar(32)}
      </ButtonBase>

      <Menu
        id={menuId}
        anchorEl={anchor}
        open={open}
        // Escape in a list goes back to the account view; anywhere else it closes the menu.
        onClose={(_event, reason) => (view !== "account" && reason === "escapeKeyDown" ? showAccount() : close())}
        action={popover}
        anchorOrigin={anchorOrigin}
        transformOrigin={transformOrigin}
        slotProps={{
          list: { "aria-labelledby": triggerId, sx: { py: 0.75 } },
          paper: {
            sx: (theme: Theme) => ({
              ...gap,
              minWidth: 248,
              maxWidth: 300,
              borderRadius: `${theme.tokens.radius.lg}px`,
              border: 1,
              borderColor: "divider",
              boxShadow: theme.tokens.shadow.md,
              backgroundImage: "none",
            }),
          },
        }}
      >
        {view !== "account"
          ? [
              <MenuItem key="back" onClick={showAccount} sx={itemSx}>
                <ListItemIcon>
                  <ArrowBackIcon fontSize="small" />
                </ListItemIcon>
                {t("profileMenu.back")}
              </MenuItem>,
              <Divider key="back-divider" sx={{ my: 0.75 }} />,
              ...(view === "themes"
                ? themeMenuItems({
                    currentTheme,
                    expanded,
                    onToggle: (category) => setExpanded((prev) => (prev === category ? null : category)),
                    onSelect: setTheme,
                    t,
                  })
                : [
                    ...routing.locales.map((code) => {
                      const selected = code === locale;
                      return (
                        <MenuItem
                          key={`language-${code}`}
                          role="menuitemradio"
                          aria-checked={selected}
                          selected={selected}
                          // As in the theme list: focus lands on the current language when the menu turns into the list.
                          autoFocus={selected}
                          lang={code}
                          onClick={() => (selected ? close() : void switchTo(code))}
                          sx={(theme: Theme) => ({ ...itemSx(theme), justifyContent: "space-between" })}
                        >
                          {nativeName(code)}
                          <CheckIcon fontSize="small" color="primary" sx={{ visibility: selected ? "visible" : "hidden" }} />
                        </MenuItem>
                      );
                    }),
                    ...(languageFailed
                      ? [
                          <Box key="language-failed" component="li" role="none" sx={{ px: 2, pt: 1, pb: 0.5 }}>
                            <Typography role="alert" variant="caption" component="p" sx={{ color: "error.main" }}>
                              {t("languageMenu.saveFailed")}
                            </Typography>
                          </Box>,
                        ]
                      : []),
                  ]),
            ]
          : [
              // Who is signed in: not an item, so the arrow keys skip it.
              <SignedInHeader key="who">
                {avatar(32)}
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                    {name}
                  </Typography>
                  {email && (
                    <Typography variant="caption" component="div" noWrap sx={{ color: "text.secondary" }}>
                      {email}
                    </Typography>
                  )}
                </Box>
              </SignedInHeader>,
              <Divider key="who-divider" sx={{ my: 0.75 }} />,
              <MenuItem key="settings" component={Link} href={SHELL_PATHS.settings} onClick={close} sx={itemSx}>
                <ListItemIcon>
                  <TuneIcon fontSize="small" />
                </ListItemIcon>
                {t("profileMenu.settings")}
              </MenuItem>,
              <MenuItem key="billing" component={Link} href={SHELL_PATHS.billing} onClick={close} sx={itemSx}>
                <ListItemIcon>
                  <AccountBalanceWalletOutlinedIcon fontSize="small" />
                </ListItemIcon>
                {t("profileMenu.billing")}
                {balanceCents !== null && (
                  <Box
                    component="span"
                    sx={(theme) => ({ ml: "auto", pl: 2, fontFamily: theme.tokens.font.mono, typography: "caption", color: "text.secondary" })}
                  >
                    {formatCredit(balanceCents, locale)}
                  </Box>
                )}
              </MenuItem>,
              ...(showTheme
                ? [
                    <MenuItem key="theme" onClick={showThemes} autoFocus={returnedFrom === "themes"} aria-haspopup="menu" sx={itemSx}>
                      <ListItemIcon>
                        <PaletteOutlinedIcon fontSize="small" />
                      </ListItemIcon>
                      {t("profileMenu.theme")}
                      <Box component="span" sx={{ ml: "auto", pl: 2, typography: "caption", color: "text.secondary" }}>
                        {themeName(currentTheme)}
                      </Box>
                    </MenuItem>,
                  ]
                : []),
              ...(languages
                ? [
                    <MenuItem
                      key="language"
                      onClick={showLanguages}
                      autoFocus={returnedFrom === "languages"}
                      aria-haspopup="menu"
                      sx={itemSx}
                    >
                      <ListItemIcon>
                        <LanguageIcon fontSize="small" />
                      </ListItemIcon>
                      {t("profileMenu.language")}
                      <Box component="span" sx={{ ml: "auto", pl: 2, typography: "caption", color: "text.secondary" }}>
                        {nativeName(locale)}
                      </Box>
                    </MenuItem>,
                  ]
                : []),
              <Divider key="out-divider" sx={{ my: 0.75 }} />,
              <MenuItem
                key="logout"
                // A full page load: the client router would run the Auth0 logout handler in a background fetch.
                component="a"
                href="/auth/logout"
                onClick={() => {
                  clearSignedInStorage();
                  close();
                }}
                sx={itemSx}
              >
                <ListItemIcon>
                  <LogoutIcon fontSize="small" />
                </ListItemIcon>
                {t("profileMenu.logOut")}
              </MenuItem>,
            ]}
      </Menu>
    </>
  );
}
