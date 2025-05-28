"use client";

import React from "react";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import Link from "next/link";
import { useTheme } from "@mui/material/styles";
import IconButton from "@mui/material/IconButton";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import { useUiStore } from "@/store/uiStore"; // Assuming @ is configured for src path
import AuthButtons from "./AuthButtons"; // Import the AuthButtons component
import { useUser } from "@auth0/nextjs-auth0"; // Import useUser
import { usePathname } from "next/navigation"; // Import usePathname
import { Modal } from "@mui/material";

const Navbar = () => {
  const theme = useTheme();
  const { theme: currentThemeMode, toggleTheme } = useUiStore();
  const { user, isLoading } = useUser(); // Get user state
  const pathname = usePathname(); // Get current pathname

  const showDashboardButton =
    user && !isLoading && pathname && !pathname.startsWith("/dashboard");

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
        <IconButton sx={{ ml: 1 }} onClick={toggleTheme} color="inherit">
          {currentThemeMode === "dark" ? (
            <Brightness7Icon />
          ) : (
            <Brightness4Icon />
          )}
        </IconButton>
        <Box sx={{ display: { xs: "none", sm: "block" }, ml: 2 }}>
          <AuthButtons />
        </Box>
        {/* Add mobile menu handler here if needed */}
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;
