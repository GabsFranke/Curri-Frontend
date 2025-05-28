"use client";

import React from "react";
import { useUser } from "@auth0/nextjs-auth0";
import Box from "@mui/material/Box";
import Avatar from "@mui/material/Avatar";
import Typography from "@mui/material/Typography";
import IconButton from "@mui/material/IconButton";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import ListItemButton from "@mui/material/ListItemButton";
import Button from "@mui/material/Button"; // Added for Login/Signup
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import LogoutIcon from "@mui/icons-material/Logout";
import Link from "next/link";
import Skeleton from "@mui/material/Skeleton";

const UserProfileMenu = () => {
  const { user, isLoading } = useUser();
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  const handleClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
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
        href="/auth/login?returnTo=/dashboard" // Using standard API endpoint
      >
        Login / Signup
      </Button>
    );
  }

  const userName = user.name || user.nickname || user.email || "User";

  // This Box styling is more suited for the sidebar.
  // For Navbar, we might want a simpler Box or direct IconButton.
  // Consider passing a 'variant' prop if styling needs to differ significantly.
  return (
    <Box sx={{ p: 1, display: "flex", alignItems: "center", width: "100%" }}>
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
        PaperProps={{
          elevation: 0,
          sx: {
            overflow: "visible",
            filter: "drop-shadow(0px 2px 8px rgba(0,0,0,0.32))",
            mt: 1.5,
            "& .MuiAvatar-root": {
              width: 32,
              height: 32,
              ml: -0.5,
              mr: 1,
            },
            "&:before": {
              content: '""',
              display: "block",
              position: "absolute",
              top: 0,
              right: 14,
              width: 10,
              height: 10,
              bgcolor: "background.paper",
              transform: "translateY(-50%) rotate(45deg)",
              zIndex: 0,
            },
          },
        }}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
      >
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
        <Link
          href="/auth/logout"
          passHref
          style={{ textDecoration: "none", color: "inherit" }}
        >
          {/* ListItemButton should not be component="a" here as Link provides the anchor */}
          <ListItemButton
            onClick={handleClose}
            sx={{ pl: 2, pr: 2, pt: 1, pb: 1, width: "100%" }}
          >
            <ListItemIcon sx={{ minWidth: "auto", mr: 1.5 }}>
              <LogoutIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText
              primary="Logout"
              primaryTypographyProps={{ fontSize: "0.875rem" }}
            />
          </ListItemButton>
        </Link>
      </Menu>
    </Box>
  );
};

export default UserProfileMenu;
