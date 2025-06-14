"use client";

import React from "react";
import IconButton from "@mui/material/IconButton";
import Brightness4Icon from "@mui/icons-material/Brightness4";
import Brightness7Icon from "@mui/icons-material/Brightness7";
import { useUiStore } from "@/store/uiStore";
import { SxProps, Theme } from "@mui/material/styles";

interface ThemeToggleButtonProps {
  sx?: SxProps<Theme>;
}

const ThemeToggleButton: React.FC<ThemeToggleButtonProps> = ({ sx }) => {
  const { theme: currentThemeMode, toggleTheme } = useUiStore();

  return (
    <IconButton sx={sx} onClick={toggleTheme} color="inherit">
      {" "}
      {currentThemeMode === "dark" ? <Brightness7Icon /> : <Brightness4Icon />}
    </IconButton>
  );
};

export default ThemeToggleButton;
