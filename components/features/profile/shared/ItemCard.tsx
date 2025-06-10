"use client";

import React from "react";
import Box from "@mui/material/Box";
import { Theme } from "@mui/material/styles";
import { SxProps } from "@mui/system";

export interface ItemCardProps {
  children: React.ReactNode;
  index: number; // Used for alternating background or other index-based styling
  actions?: React.ReactNode;
  isHighlighted?: boolean; // e.g., for current job in experience
  onClick?: (event: React.MouseEvent<HTMLDivElement>) => void;
  sx?: SxProps<Theme>;
}

const ItemCard: React.FC<ItemCardProps> = ({
  children,
  index,
  actions,
  isHighlighted = false,
  onClick,
  sx = {},
}) => {
  const hasActions = React.Children.count(actions) > 0;

  return (
    <Box
      sx={{
        position: "relative",
        mb: 0.75,
        p: { xs: 2, md: 2.5 }, // Responsive padding
        borderRadius: 2,
        backgroundColor: index % 2 === 0 ? "grey.50" : "background.paper",
        transition: "all 0.2s ease-in-out",
        border: "1px solid transparent",
        cursor: "default",
        "&:hover": {
          backgroundColor: "action.hover",
          borderColor: "primary.main",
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
          backgroundColor: isHighlighted ? "primary.main" : "grey.500",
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
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                onClick(e as any); // Cast needed as onKeyPress event type differs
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
        <Box sx={{ flex: 1, pl: 2 }}>
          {" "}
          {/* Padding left to account for the highlight bar */}
          {children}
        </Box>

        {hasActions && (
          <Box
            className="action-buttons-container" // Specific class for targeting
            sx={{
              display: "flex",
              alignItems: "flex-start", // Align to top of card
              gap: 0.5,
              ml: 2, // Margin left for spacing from content
              opacity: 0, // Initially hidden
              transform: "translateX(8px)", // Initially shifted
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
