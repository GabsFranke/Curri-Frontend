"use client";

import React from "react";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import Link from "next/link";
// import { useTheme } from "@mui/material/styles"; // No longer directly used here
// import IconButton from "@mui/material/IconButton"; // No longer directly used here
// import Brightness4Icon from "@mui/icons-material/Brightness4"; // Moved to ThemeToggleButton
// import Brightness7Icon from "@mui/icons-material/Brightness7"; // Moved to ThemeToggleButton
// import { useUiStore } from "@/store/uiStore"; // Moved to ThemeToggleButton
import { useUser } from "@auth0/nextjs-auth0";
import { usePathname } from "next/navigation";
import ThemeToggleButton from "../common/ThemeToggleButton"; // Added
import UserProfileMenu from "../common/UserProfileMenu"; // Added
import { Modal } from "@mui/material";

const Navbar = () => {
  // const theme = useTheme(); // No longer directly used here
  // const { theme: currentThemeMode, toggleTheme } = useUiStore(); // Moved to ThemeToggleButton
  const { user, isLoading } = useUser();
  const pathname = usePathname();

  const showDashboardButton =
    user && !isLoading && pathname && !pathname.startsWith("/dashboard");

  if (pathname?.startsWith("/dashboard")) {
    return null;
  }

  return (
    <AppBar position="static" color="default" elevation={1}>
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
            TalentCV
          </Link>
        </Typography>
        <Box sx={{ display: { xs: "none", sm: "block" }, mr: 1 }}>
          <Link href="/features" passHref>
            <Button color="inherit" sx={{ mr: 1 }}>
              Features
            </Button>
          </Link>
          <Link href="/pricing" passHref>
            <Button color="inherit" sx={{ mr: 1 }}>
              Pricing
            </Button>
          </Link>
        </Box>
        {showDashboardButton && (
          <Button
            color="primary"
            variant="contained"
            href="/dashboard"
            sx={{ mr: 1 }}
          >
            Dashboard
          </Button>
        )}
        <ThemeToggleButton />
        <Box sx={{ display: { xs: "none", sm: "block" }, ml: 1 }}>
          {" "}
          {/* Adjusted margin slightly */}
          <UserProfileMenu />
        </Box>
        {/* Add mobile menu handler here if needed */}
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;
