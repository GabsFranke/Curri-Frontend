"use client";

import React from "react";
import { useTheme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import { Theme } from "@mui/material/styles";
import { SxProps } from "@mui/system";

export interface FormActionButton {
  id: string;
  label: string;
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  variant?: "text" | "outlined" | "contained";
  color?:
    | "inherit"
    | "primary"
    | "secondary"
    | "success"
    | "error"
    | "info"
    | "warning";
  startIcon?: React.ReactNode;
  disabled?: boolean;
  isLoading?: boolean;
  type?: "button" | "submit" | "reset";
  sx?: SxProps<Theme>; // Allow individual button styling
}

export interface FormActionButtonsProps {
  buttons: FormActionButton[];
  align?: "flex-start" | "center" | "flex-end";
  sx?: SxProps<Theme>;
  showTopBorder?: boolean;
  spacing?: number; // MUI spacing unit
}

const FormActionButtons: React.FC<FormActionButtonsProps> = ({
  buttons,
  align = "flex-end",
  sx = {},
  showTopBorder = false,
  spacing = 2,
}) => {
  const theme = useTheme();
  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: align,
        gap: spacing,
        ...(showTopBorder && {
          borderTop: 1,
          borderColor: "divider",
          pt: 2, // Padding top if border is shown
        }),
        mt: 3, // Default margin top to separate from form content
        ...sx,
      }}
    >
      {buttons.map((buttonProps) => (
        <Button
          key={buttonProps.id}
          type={buttonProps.type || "button"}
          variant={buttonProps.variant || "outlined"}
          color={buttonProps.color || "primary"}
          onClick={buttonProps.onClick}
          disabled={buttonProps.disabled || buttonProps.isLoading}
          startIcon={
            buttonProps.isLoading ? (
              <CircularProgress size={20} color="inherit" />
            ) : (
              buttonProps.startIcon
            )
          }
          sx={{
            borderRadius: theme.shape.borderRadius,
            px: theme.spacing(3),
            py: theme.spacing(1),
            minWidth: buttonProps.label.length > 10 ? 140 : 100,
            ...buttonProps.sx,
          }}
        >
          {buttonProps.isLoading ? "Processing..." : buttonProps.label}
        </Button>
      ))}
    </Box>
  );
};

export default FormActionButtons;
