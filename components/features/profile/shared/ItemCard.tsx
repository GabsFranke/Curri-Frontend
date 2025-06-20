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
  suggestionStatus?: "new" | "updated" | null;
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
  suggestionStatus = null,
  onClick,
  sx = {},
}) => {
  const hasActions = React.Children.count(actions) > 0;

  return (
    <Box
      sx={{
        position: "relative",
        mb: 0.75,
        p: { xs: 2, md: 2.5 },
        borderRadius: 2,
        backgroundColor:
          index % 2 === 0 ? "background.alternate" : "background.paper",
        transition: "all 0.2s ease-in-out",
        border: "1px solid transparent",
        cursor: "default",
        "&:hover": {
          backgroundColor: "action.hover",
          borderColor: suggestionStatus ? "warning.main" : "primary.main",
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
          backgroundColor: suggestionStatus
            ? "warning.main"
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
        <Box sx={{ flex: 1, pl: 2 }}>{children}</Box>

        {hasActions && (
          <Box
            className="action-buttons-container"
            sx={{
              display: "flex",
              alignItems: "flex-start",
              gap: 0.5,
              ml: 2,
              opacity: 0,
              transform: "translateX(8px)",
              transition:
                "opacity 0.2s ease-in-out, transform 0.2s ease-in-out",
            }}
          >
            {actions}
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default ItemCard;
