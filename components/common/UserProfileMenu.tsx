"use client";

import React, { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
import type { PopoverOrigin } from "@mui/material/Popover";
import type { SxProps, Theme } from "@mui/material/styles";
import AccountBalanceWalletOutlinedIcon from "@mui/icons-material/AccountBalanceWalletOutlined";
import LogoutIcon from "@mui/icons-material/Logout";
import TuneIcon from "@mui/icons-material/Tune";
import UnfoldMoreIcon from "@mui/icons-material/UnfoldMore";
import { SHELL_PATHS } from "@/components/dashboard/shell/shellRoutes";
import { formatCredit } from "@/lib/formatters";
import { useBillingStore } from "@/store/billingStore";

type MenuPlacement = "up" | "right" | "down";

interface UserProfileMenuProps {
  /** "row": the avatar, name and email, for the expanded sidebar; "avatar": the avatar alone. */
  variant?: "row" | "avatar";
  /** Where the menu opens from its trigger: above it, on its right, or under it. */
  menuPlacement?: MenuPlacement;
  sx?: SxProps<Theme>;
  /** Where Login goes when signed out; the dashboard by default. */
  loginHref?: string;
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

/**
 * The account menu: who is signed in, Settings, Billing (with the credit
 * balance) and Log out. Its trigger is the avatar, or a row with the
 * avatar, name and email (`variant="row"`). Signed out, it is a Login button.
 */
export default function UserProfileMenu({
  variant = "avatar",
  menuPlacement = "down",
  sx,
  loginHref = "/auth/login?returnTo=/dashboard",
}: UserProfileMenuProps) {
  const { user, isLoading } = useUser();
  const router = useRouter();
  const balanceCents = useBillingStore((state) => state.balanceCents);
  const fetchBalance = useBillingStore((state) => state.fetchBalance);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const triggerId = useId();
  const open = Boolean(anchor);

  // The balance in the menu is fresh each time it opens.
  useEffect(() => {
    if (open) fetchBalance();
  }, [open, fetchBalance]);

  if (isLoading) {
    return variant === "row" ? (
      <Box sx={[{ display: "flex", alignItems: "center", gap: 1.25, px: 0.75, py: 0.75 }, ...(Array.isArray(sx) ? sx : [sx])]}>
        <Skeleton variant="circular" width={30} height={30} />
        <Skeleton variant="text" width={110} />
      </Box>
    ) : (
      <Skeleton variant="circular" width={32} height={32} sx={sx} />
    );
  }

  if (!user) {
    return (
      <Button variant="contained" color="primary" component="a" href={loginHref} sx={sx}>
        Login
      </Button>
    );
  }

  // Auth0 names an email sign-up by its email: its nickname (the part before the @) reads better there.
  const name = (user.name && !user.name.includes("@") ? user.name : user.nickname) || user.email || "Your account";
  const email = user.email && user.email !== name ? user.email : null;
  const close = () => setAnchor(null);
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
        onClick={(event) => setAnchor(event.currentTarget)}
        aria-label={variant === "row" ? undefined : `Account: ${name}`}
        aria-haspopup="menu"
        aria-controls={open ? menuId : undefined}
        aria-expanded={open}
        sx={[
          (theme: Theme) => ({
            borderRadius: variant === "row" ? `${theme.tokens.radius.md}px` : "50%",
            transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
            ...(variant === "row" && {
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-start",
              gap: 1.25,
              minWidth: 0,
              px: 0.75,
              py: 0.75,
              textAlign: "left",
              bgcolor: open ? "background.alternate" : "transparent",
              "&:hover": { bgcolor: "background.alternate" },
            }),
          }),
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        {avatar(variant === "row" ? 30 : 32)}
        {variant === "row" && (
          <>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="body2" noWrap sx={{ fontWeight: 500, color: "text.primary" }}>
                {name}
              </Typography>
              {email && (
                <Typography variant="caption" component="div" noWrap sx={{ color: "text.secondary" }}>
                  {email}
                </Typography>
              )}
            </Box>
            <UnfoldMoreIcon fontSize="small" sx={{ color: "text.secondary", flexShrink: 0 }} />
          </>
        )}
      </ButtonBase>

      <Menu
        id={menuId}
        anchorEl={anchor}
        open={open}
        onClose={close}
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
        {/* Who is signed in: not an item, so the arrow keys skip it. */}
        <Box component="li" role="none" sx={{ display: "flex", alignItems: "center", gap: 1.25, px: 2, pt: 0.75, pb: 1.25 }}>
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
        </Box>
        <Divider sx={{ my: 0.75 }} />
        <MenuItem component={Link} href={SHELL_PATHS.settings} onClick={close} sx={itemSx}>
          <ListItemIcon>
            <TuneIcon fontSize="small" />
          </ListItemIcon>
          Settings
        </MenuItem>
        <MenuItem component={Link} href={SHELL_PATHS.billing} onClick={close} sx={itemSx}>
          <ListItemIcon>
            <AccountBalanceWalletOutlinedIcon fontSize="small" />
          </ListItemIcon>
          Billing
          {balanceCents !== null && (
            <Box
              component="span"
              sx={(theme) => ({ ml: "auto", pl: 2, fontFamily: theme.tokens.font.mono, typography: "caption", color: "text.secondary" })}
            >
              {formatCredit(balanceCents)}
            </Box>
          )}
        </MenuItem>
        <Divider sx={{ my: 0.75 }} />
        <MenuItem
          onClick={() => {
            close();
            router.push("/auth/logout");
          }}
          sx={itemSx}
        >
          <ListItemIcon>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          Log out
        </MenuItem>
      </Menu>
    </>
  );
}
