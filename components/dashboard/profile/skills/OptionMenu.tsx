"use client";

import { useId, useState, type MouseEvent, type ReactNode } from "react";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";

export interface OptionMenuOption {
  value: string;
  label: string;
}

export interface OptionMenuProps {
  /** What the button shows. */
  children: ReactNode;
  options: OptionMenuOption[];
  onSelect: (value: string) => void;
  /** The option checked in the menu; without it the options are actions. */
  value?: string;
  /** Accessible name when the shown text is not enough, e.g. "Proficiency for React: Advanced". */
  label?: string;
  disabled?: boolean;
  /** A value in a line of text (a skill's proficiency) instead of a small button. */
  inline?: boolean;
  className?: string;
}

/**
 * A button that opens a list of options and passes on the one picked: a
 * skill's proficiency, a category for the selected skills, a filter.
 */
export default function OptionMenu({ children, options, onSelect, value, label, disabled = false, inline = false, className }: OptionMenuProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const trigger = {
    className,
    disabled,
    "aria-label": label,
    "aria-haspopup": "menu" as const,
    "aria-expanded": Boolean(anchor),
    // The menu is in the page only while open.
    "aria-controls": anchor ? menuId : undefined,
    onClick: (event: MouseEvent<HTMLElement>) => setAnchor(event.currentTarget),
  };

  return (
    <>
      {inline ? (
        <ButtonBase
          {...trigger}
          sx={(theme) => ({
            typography: "caption",
            color: "text.secondary",
            whiteSpace: "nowrap",
            px: 0.5,
            borderRadius: `${theme.tokens.radius.sm / 2}px`,
            transition: `box-shadow ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, opacity ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            "&:hover": { boxShadow: `0 0 0 2px ${theme.palette.divider}` },
            "&.Mui-focusVisible": { boxShadow: `0 0 0 2px ${theme.palette.primary.main}` },
          })}
        >
          {children}
        </ButtonBase>
      ) : (
        <Button {...trigger} size="small" color="inherit" endIcon={<KeyboardArrowDownIcon />} sx={{ whiteSpace: "nowrap" }}>
          {children}
        </Button>
      )}
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        slotProps={{
          paper: {
            sx: (theme) => ({
              mt: 0.5,
              borderRadius: `${theme.tokens.radius.lg}px`,
              border: 1,
              borderColor: "divider",
              boxShadow: theme.tokens.shadow.md,
            }),
          },
        }}
      >
        {options.map((option) => (
          <MenuItem
            key={option.value}
            selected={value !== undefined && option.value === value}
            role={value !== undefined ? "menuitemradio" : "menuitem"}
            aria-checked={value !== undefined ? option.value === value : undefined}
            onClick={() => {
              setAnchor(null);
              onSelect(option.value);
            }}
            sx={{ typography: "body2" }}
          >
            {option.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
