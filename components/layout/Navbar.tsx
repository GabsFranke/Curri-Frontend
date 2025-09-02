"use client";

import React, { useState } from "react";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import Link from "next/link";
import { useUser } from "@auth0/nextjs-auth0";
import { usePathname } from "next/navigation";
import ThemeToggleButton from "../common/ThemeToggleButton";
import UserProfileMenu from "../common/UserProfileMenu";
import IconButton from "@mui/material/IconButton";
import MenuIcon from "@mui/icons-material/Menu";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Divider from "@mui/material/Divider";

const Navbar = () => {
  const { user, isLoading } = useUser();
  const pathname = usePathname();
  const [mobileMenuAnchor, setMobileMenuAnchor] = useState<null | HTMLElement>(
    null
  );

  const handleMobileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setMobileMenuAnchor(event.currentTarget);
  };

  const handleMobileMenuClose = () => {
    setMobileMenuAnchor(null);
  };

  const showDashboardButton =
    user && !isLoading && pathname && !pathname.startsWith("/dashboard");

  if (pathname?.startsWith("/dashboard")) {
    return null;
  }

  return (
    <AppBar position="static" color="default" elevation={2}>
      <Toolbar>
        <Typography
          variant="h6"
          component="div"
          sx={{ flexGrow: 1, fontWeight: "bold" }}
        >
          <Link
            href="/"
            passHref
            style={{ textDecoration: "none", color: "inherit" }}
          >
            Curri
          </Link>
        </Typography>
        <Box sx={{ display: { xs: "none", sm: "block" } }}>
          <Link href="/features" passHref>
            <Button color="inherit">Features</Button>
          </Link>
          <Link href="/pricing" passHref>
            <Button color="inherit">Pricing</Button>
          </Link>
        </Box>
        {showDashboardButton && (
          <Button
            color="primary"
            variant="contained"
            href="/dashboard"
            sx={{ mr: 1, display: { xs: "none", sm: "block" } }}
          >
            Dashboard
          </Button>
        )}
        <ThemeToggleButton sx={{ display: { xs: "none", sm: "block" } }} />
        <Box sx={{ display: { xs: "none", sm: "block" }, ml: 1 }}>
          <UserProfileMenu />
        </Box>
        <IconButton
          color="inherit"
          aria-label="open mobile menu"
          edge="start"
          onClick={handleMobileMenuOpen}
          sx={{ mr: 1, display: { sm: "none" } }}
        >
          <MenuIcon />
        </IconButton>
      </Toolbar>
      <Menu
        anchorEl={mobileMenuAnchor}
        open={Boolean(mobileMenuAnchor)}
        onClose={handleMobileMenuClose}
        onClick={handleMobileMenuClose}
        sx={{ display: { sm: "none" } }}
      >
        <MenuItem component={Link} href="/features">
          Features
        </MenuItem>
        <MenuItem component={Link} href="/pricing">
          Pricing
        </MenuItem>
        {showDashboardButton && (
          <MenuItem component={Link} href="/dashboard">
            Dashboard
          </MenuItem>
        )}
        <Divider />
        <Box sx={{ px: 1, py: 0.5 }} onClick={(e) => e.stopPropagation()}>
          <UserProfileMenu variant="compact" />
        </Box>
      </Menu>
    </AppBar>
  );
};

export default Navbar;
