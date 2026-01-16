"use client";

import React from "react";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet";
import { formatElapsedTime, formatCurrency } from "@/lib/formatters";

interface MessageMetadataProps {
  elapsedTime?: number | null;
  creditsUsed?: number | null;
}

const MessageMetadata: React.FC<MessageMetadataProps> = ({
  elapsedTime,
  creditsUsed,
}) => {
  const theme = useTheme();

  // Don't render if no data
  if (!elapsedTime && !creditsUsed) {
    return null;
  }

  return (
    <Box
      sx={{
        display: "flex",
        gap: 2,
        mt: 1,
        pt: 1,
        borderTop: `1px solid ${theme.palette.divider}`,
        alignItems: "center",
      }}
    >
      {elapsedTime && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <AccessTimeIcon
            sx={{
              fontSize: "0.875rem",
              color: theme.palette.text.secondary,
            }}
          />
          <Typography
            variant="caption"
            sx={{
              color: theme.palette.text.secondary,
              fontSize: "0.75rem",
            }}
          >
            {formatElapsedTime(elapsedTime)}
          </Typography>
        </Box>
      )}
      {creditsUsed && (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
          <AccountBalanceWalletIcon
            sx={{
              fontSize: "0.875rem",
              color: theme.palette.text.secondary,
            }}
          />
          <Typography
            variant="caption"
            sx={{
              color: theme.palette.text.secondary,
              fontSize: "0.75rem",
            }}
          >
            {formatCurrency(creditsUsed)}
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export default MessageMetadata;
