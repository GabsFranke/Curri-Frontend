"use client";

import React, { useRef, useState } from "react";
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import ClickAwayListener from "@mui/material/ClickAwayListener";
import MenuItem from "@mui/material/MenuItem";
import MenuList from "@mui/material/MenuList";
import Paper from "@mui/material/Paper";
import Popper from "@mui/material/Popper";
import Typography from "@mui/material/Typography";
import CheckIcon from "@mui/icons-material/Check";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import type { ModelConfig, ThinkingLevel } from "@/types/modelConfig";

export const THINKING_LEVEL_LABELS: Record<ThinkingLevel, string> = {
  off: "Off",
  low: "Low",
  medium: "Medium",
  high: "High",
  xhigh: "Extra high",
  max: "Max",
  on: "On",
};

interface ThinkingSelectorProps {
  /** The active model's thinking control; nothing shows without it. */
  thinking?: ModelConfig["thinking"];
  /** The chosen level; undefined means the model's default. */
  value?: ThinkingLevel;
  onChange: (level: ThinkingLevel) => void;
  disabled?: boolean;
}

/** How hard the model thinks: a small chip that opens the levels the model offers. */
export const ThinkingSelector: React.FC<ThinkingSelectorProps> = ({ thinking, value, onChange, disabled = false }) => {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);

  if (!thinking || thinking.levels.length === 0) return null;

  const current = value && thinking.levels.includes(value) ? value : thinking.default;
  const isOff = current === "off";

  const close = () => {
    setOpen(false);
    anchorRef.current?.focus();
  };

  return (
    <>
      <Chip
        ref={anchorRef}
        size="small"
        variant="outlined"
        clickable
        disabled={disabled}
        icon={<LightbulbOutlinedIcon />}
        label={isOff ? "Thinking off" : `Thinking: ${THINKING_LEVEL_LABELS[current]}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? "thinking-menu" : undefined}
        onClick={() => setOpen(!open)}
        sx={{
          flex: "none",
          minWidth: 0,
          mb: 0.375,
          color: isOff ? "text.secondary" : "primary.text",
          borderColor: isOff ? "divider" : "primary.line",
          "& .MuiChip-icon": { color: "inherit" },
        }}
      />
      {/* In place, not portalled, so the phone sheet's focus trap keeps it; fixed, so the panel's overflow never clips it. */}
      <Popper
        open={open}
        anchorEl={anchorRef.current}
        placement="top-start"
        disablePortal
        popperOptions={{ strategy: "fixed" }}
        sx={(theme) => ({ zIndex: theme.zIndex.modal })}
      >
        <ClickAwayListener
          onClickAway={(event) => {
            if (anchorRef.current?.contains(event.target as Node)) return;
            setOpen(false);
          }}
        >
          <Paper
            id="thinking-menu"
            sx={(theme) => ({
              mb: 1,
              minWidth: 220,
              border: 1,
              borderColor: "divider",
              borderRadius: `${theme.tokens.radius.lg}px`,
              boxShadow: theme.tokens.shadow.md,
            })}
          >
            <MenuList
              autoFocusItem
              aria-label="Thinking level"
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  event.stopPropagation();
                  close();
                } else if (event.key === "Tab") {
                  setOpen(false);
                }
              }}
            >
              {thinking.levels.map((level) => (
                <MenuItem
                  key={level}
                  role="menuitemradio"
                  aria-checked={level === current}
                  selected={level === current}
                  onClick={() => {
                    onChange(level);
                    close();
                  }}
                >
                  <CheckIcon fontSize="small" sx={{ mr: 1, visibility: level === current ? "visible" : "hidden" }} />
                  {THINKING_LEVEL_LABELS[level]}
                  {level === thinking.default && (
                    <Box component="span" sx={{ ml: "auto", pl: 2, color: "text.secondary", typography: "caption" }}>
                      default
                    </Box>
                  )}
                </MenuItem>
              ))}
            </MenuList>
            <Typography
              variant="caption"
              component="p"
              sx={{ m: 0, px: 2, pt: 1, pb: 1.25, color: "text.secondary", borderTop: 1, borderColor: "divider" }}
            >
              Higher levels think longer and cost more.
            </Typography>
          </Paper>
        </ClickAwayListener>
      </Popper>
    </>
  );
};

export default ThinkingSelector;
