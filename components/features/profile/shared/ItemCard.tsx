"use client";

import React from "react";
import Box from "@mui/material/Box";
import { Theme } from "@mui/material/styles";
import { SxProps } from "@mui/system";

export interface ItemCardProps {
  children: React.ReactNode;
  index: number;
  actions?: React.ReactNode;
  isHighlighted?: boolean;
  suggestionType?: "new" | "updated" | null;
  isRecentlyUpdated?: boolean;
  onClick?: (
    event:
      | React.MouseEvent<HTMLDivElement>
      | React.KeyboardEvent<HTMLDivElement>
  ) => void;
  sx?: SxProps<Theme>;
}

const ItemCard: React.FC<ItemCardProps> = ({
  children,
  index,
  actions,
  isHighlighted = false,
  suggestionType = null,
  isRecentlyUpdated = false,
  onClick,
  sx = {},
}) => {
  const hasActions = React.Children.count(actions) > 0;

  return (
    <Box
      sx={{
        position: "relative",
        p: { xs: 2, md: 2.5 },
        backgroundColor:
          index % 2 === 0 ? "background.paper" : "background.alternate",
        transition: "all 0.2s ease-in-out",
        border: "1px solid transparent",
        cursor: "default",
        "&:hover": {
          backgroundColor: "action.hover",
          borderColor: suggestionType 
            ? "warning.main" 
            : isRecentlyUpdated 
            ? "success.main" 
            : "primary.main",
          transform: "translateX(4px)",
          boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
          ...(hasActions && {
            "& .action-buttons-container": {
              opacity: 1,
              transform: "translateX(0)",
            },
          }),
        },
        "&::before": {
          // Highlight bar
          content: '""',
          position: "absolute",
          left: 0,
          top: "10%",
          bottom: "10%",
          width: 4,
          backgroundColor: suggestionType
            ? "warning.main"
            : isRecentlyUpdated
            ? "success.main"
            : isHighlighted
            ? "primary.main"
            : "gray",
          borderTopRightRadius: 2,
          borderBottomRightRadius: 2,
          transition: "background-color 0.2s ease-in-out",
        },
        ...sx,
      }}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyPress={
        onClick
          ? (e: React.KeyboardEvent<HTMLDivElement>) => {
              if (e.key === "Enter" || e.key === " ") {
                onClick(e);
              }
            }
          : undefined
      }
    >
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
        }}
      >
        <Box sx={{ flex: 1, pl: 2, position: "relative" }}>
          {children}
          {hasActions && (
            <Box
              className="action-buttons-container"
              sx={{
                display: "flex",
                position: "absolute",
                p: 1,
                top: "0",
                right: "5px",
                opacity: 0,
                transition:
                  "opacity 0.2s ease-in-out, transform 0.2s ease-in-out",
              }}
            >
              {actions}
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
};

export default ItemCard;
