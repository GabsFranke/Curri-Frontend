"use client";

import React from "react";
import Box from "@mui/material/Box";
import { useTheme } from "@mui/material/styles";

interface LoadingMessageProps {
  showAvatar?: boolean;
  agentName?: string;
}

const LoadingMessage: React.FC<LoadingMessageProps> = ({}) => {
  const theme = useTheme();

  return (
    <Box>
      {/* Loading content */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          ml: 0.5,
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 0.5,
          }}
        >
          {[0, 1, 2].map((index) => (
            <Box
              key={index}
              sx={{
                width: 4,
                height: 4,
                borderRadius: "50%",
                backgroundColor: theme.palette.text.secondary,
                opacity: 0.4,
                animation: "dotPulse 1.4s infinite ease-in-out",
                animationDelay: `${index * 0.16}s`,
                "@keyframes dotPulse": {
                  "0%, 80%, 100%": {
                    opacity: 0.4,
                    transform: "scale(1)",
                  },
                  "40%": {
                    opacity: 1,
                    transform: "scale(1.2)",
                  },
                },
              }}
            />
          ))}
        </Box>
      </Box>
    </Box>
  );
};

export default LoadingMessage;
