"use client";

import React from "react";
import { useUser } from "@auth0/nextjs-auth0";
import { useRouter } from "next/navigation";
import Box from "@mui/material/Box";
import Avatar from "@mui/material/Avatar";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import ListItemButton from "@mui/material/ListItemButton";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import LogoutIcon from "@mui/icons-material/Logout";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import Link from "next/link";
import Skeleton from "@mui/material/Skeleton";
import { shadows } from "@/styles/themeUtils";
import { SxProps, Theme } from "@mui/material/styles";
import { BalanceDisplayContainer } from "@/components/billing";

interface UserProfileMenuProps {
  variant?: "default" | "compact" | "icon";
  sx?: SxProps<Theme>;
  /** Where Login goes when signed out; the dashboard by default. */
  loginHref?: string;
}

const UserProfileMenu: React.FC<UserProfileMenuProps> = ({
  variant = "default",
  sx,
  loginHref = "/auth/login?returnTo=/dashboard",
}) => {
  const { user, isLoading } = useUser();
  const router = useRouter();
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleLogout = (event: React.MouseEvent<HTMLElement>) => {
    event.preventDefault();
    handleClose();
    router.push("/auth/logout");
  };

  if (isLoading) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", p: 1 }}>
        <Skeleton variant="circular" width={40} height={40} sx={{ mr: 1 }} />
        <Skeleton variant="text" width={100} />
      </Box>
    );
  }

  if (!user) {
    return (
      <Button
        variant="contained"
        color="primary"
        component="a"
        href={loginHref}
      >
        Login
      </Button>
    );
  }

  const userName = user.name || user.nickname || user.email || "User";

  if (variant === "compact" || variant === "icon") {
    return (
      <Box sx={sx}>
        <IconButton
          onClick={handleClick}
          size="small"
          aria-controls={open ? "account-menu" : undefined}
          aria-haspopup="true"
          aria-expanded={open ? "true" : undefined}
          sx={{ p: 0.5 }} // Minimal padding for icon button
        >
          <Avatar
            src={user.picture || undefined}
            sx={{ width: 32, height: 32 }}
          >
            {!user.picture && <AccountCircleIcon />}
          </Avatar>
        </IconButton>
        <Menu
          anchorEl={anchorEl}
          id="account-menu"
          open={open}
          onClose={handleClose}
          onClick={handleClose}
          slotProps={{
            paper: {
              elevation: 0,
              sx: (theme) => ({
                overflow: "visible",
                filter: `drop-shadow(${shadows.card(theme)})`,
                minWidth: 240,
                "& .MuiAvatar-root": {
                  width: 32,
                  height: 32,
                  ml: -0.5,
                  mr: 1,
                },
              }),
            },
          }}
          transformOrigin={{ horizontal: "right", vertical: "top" }}
          anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        >
          {user && [
            <Box key="balance" sx={{ px: 2, py: 1.5 }}>
              <BalanceDisplayContainer variant="default" showRefresh={true} />
            </Box>,
            <Divider key="divider" />,
          ]}
          <Link
            href="/dashboard/settings"
            passHref
            style={{ textDecoration: "none", color: "inherit" }}
          >
            <MenuItem onClick={handleClose}>
              <ListItemIcon>
                <AccountBalanceWalletIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary="Billing & Settings" />
            </MenuItem>
          </Link>
          <Link
            href="/dashboard/profile"
            passHref
            style={{ textDecoration: "none", color: "inherit" }}
          >
            <MenuItem onClick={handleClose}>
              <ListItemIcon>
                <AccountCircleIcon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary="My Profile" />
            </MenuItem>
          </Link>
          <ListItemButton
            onClick={handleLogout}
            sx={{ pl: 2, pr: 2, pt: 1, pb: 1, width: "100%" }}
          >
            <ListItemIcon sx={{ minWidth: "auto", mr: 1.5 }}>
              <LogoutIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText
              primary="Logout"
              slotProps={{ primary: { fontSize: "0.875rem" } }}
            />
          </ListItemButton>
        </Menu>
      </Box>
    );
  }

  return (
    <Box
      sx={{ ...sx, p: 1, display: "flex", alignItems: "center", width: "100%" }}
    >
      <IconButton
        onClick={handleClick}
        size="small"
        sx={{
          p: 0,
          borderRadius: 1,
          width: "100%",
          justifyContent: "flex-start",
        }}
        aria-controls={open ? "account-menu" : undefined}
        aria-haspopup="true"
        aria-expanded={open ? "true" : undefined}
      >
        <Avatar
          src={user.picture || undefined}
          sx={{ width: 32, height: 32, mr: 1.5 }}
        >
          {!user.picture && <AccountCircleIcon />}
        </Avatar>
        <Typography
          variant="body2"
          noWrap
          sx={{ flexGrow: 1, textAlign: "left" }}
        >
          {userName}
        </Typography>
      </IconButton>
      <Menu
        anchorEl={anchorEl}
        id="account-menu"
        open={open}
        onClose={handleClose}
        onClick={handleClose}
        slotProps={{
          paper: {
            elevation: 0,
            sx: (theme) => ({
              overflow: "visible",
              filter: `drop-shadow(${shadows.card(theme)})`,
              minWidth: 240,
              "& .MuiAvatar-root": {
                width: 32,
                height: 32,
              },
            }),
          },
        }}
      >
        {user && [
          <Box key="balance" sx={{ px: 2, py: 1.5 }}>
            <BalanceDisplayContainer variant="default" showRefresh={true} />
          </Box>,
          <Divider key="divider" />,
        ]}
        <Link
          href="/dashboard/settings"
          passHref
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <MenuItem onClick={handleClose}>
            <ListItemIcon>
              <AccountBalanceWalletIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="Billing & Settings" />
          </MenuItem>
        </Link>
        <Link
          href="/dashboard/profile"
          passHref
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <MenuItem onClick={handleClose}>
            <ListItemIcon>
              <AccountCircleIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText primary="My Profile" />
          </MenuItem>
        </Link>
        <ListItemButton
          onClick={handleLogout}
          sx={{ pl: 2, pr: 2, pt: 1, pb: 1, width: "100%" }}
        >
          <ListItemIcon sx={{ minWidth: "auto", mr: 1.5 }}>
            <LogoutIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText
            primary="Logout"
            slotProps={{ primary: { fontSize: "0.875rem" } }}
          />
        </ListItemButton>
      </Menu>
    </Box>
  );
};

export default UserProfileMenu;
