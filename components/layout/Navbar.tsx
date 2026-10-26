"use client";

import React, { Suspense, useState } from "react";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";
import Link from "next/link";
import { useUser } from "@auth0/nextjs-auth0";
import { usePathname, useSearchParams } from "next/navigation";
import ThemeSelector from "../common/ThemeSelector";
import UserProfileMenu from "../common/UserProfileMenu";
import IconButton from "@mui/material/IconButton";
import MenuIcon from "@mui/icons-material/Menu";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Divider from "@mui/material/Divider";
import { useWaitlistEnabled } from "@/hooks/useWaitlistEnabled";
import { BOARD_PATH, carryOverPath, logInHref, parseBoardUrlState } from "@/lib/jobs/boardUrlState";

type UserMenuVariant = "compact";

/** The user menu; on the job board, Login carries its search into Jobs For You, as its locked features do. */
function SearchAwareUserMenu({ variant }: { variant?: UserMenuVariant }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const loginHref =
    pathname === BOARD_PATH && searchParams ? logInHref(carryOverPath(parseBoardUrlState(searchParams))) : undefined;
  return <UserProfileMenu variant={variant} loginHref={loginHref} />;
}

/**
 * Reading the search params on a statically prerendered page needs its own
 * Suspense boundary (else the whole page renders in the browser only): the
 * server HTML has the default Login, the browser the board's.
 */
function UserMenu({ variant }: { variant?: UserMenuVariant }) {
  return (
    <Suspense fallback={<UserProfileMenu variant={variant} />}>
      <SearchAwareUserMenu variant={variant} />
    </Suspense>
  );
}

const Navbar = () => {
  const { user, isLoading } = useUser();
  const pathname = usePathname();
  const { enabled: waitlistEnabled } = useWaitlistEnabled();
  const [mobileMenuAnchor, setMobileMenuAnchor] = useState<null | HTMLElement>(
    null
  );

  const handleMobileMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setMobileMenuAnchor(event.currentTarget);
  };

  const handleMobileMenuClose = () => {
    setMobileMenuAnchor(null);
  };

  const scrollToWaitlist = () => {
    const waitlistSection = document.getElementById("waitlist-section");
    if (waitlistSection) {
      waitlistSection.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    handleMobileMenuClose();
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
          <Link href="/jobs" passHref>
            <Button color="inherit">Jobs</Button>
          </Link>
          <Link href="/pricing" passHref>
            <Button color="inherit">Pricing</Button>
          </Link>
          <Link href="/blog" passHref>
            <Button color="inherit">Blog</Button>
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
        <ThemeSelector sx={{ mr: 1, display: { xs: "none", sm: "block" } }} />
        {waitlistEnabled && !user && pathname === "/" && (
          <Button
            color="primary"
            variant="contained"
            onClick={scrollToWaitlist}
            sx={{ mr: 1, display: { xs: "none", sm: "block" } }}
          >
            Join Waitlist
          </Button>
        )}
        <Box sx={{ display: { xs: "none", sm: "block" }, ml: 1 }}>
          <UserMenu />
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
        <MenuItem component={Link} href="/jobs">
          Jobs
        </MenuItem>
        <MenuItem component={Link} href="/pricing">
          Pricing
        </MenuItem>
        <MenuItem component={Link} href="/blog">
          Blog
        </MenuItem>
        {showDashboardButton && (
          <MenuItem component={Link} href="/dashboard">
            Dashboard
          </MenuItem>
        )}
        {waitlistEnabled && !user && pathname === "/" && (
          <MenuItem onClick={scrollToWaitlist}>Join Waitlist</MenuItem>
        )}
        <Divider />
        <Box sx={{ px: 1, py: 0.5 }} onClick={(e) => e.stopPropagation()}>
          <UserMenu variant="compact" />
        </Box>
      </Menu>
    </AppBar>
  );
};

export default Navbar;
