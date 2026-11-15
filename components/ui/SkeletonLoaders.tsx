"use client";

import React from "react";
import {
  Box,
  Skeleton,
  Card,
  CardContent,
  Stack,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useTranslations } from "next-intl";
import { responsive } from "@/styles/themeUtils";

/**
 * Reusable skeleton loader components for consistent loading states across the application
 * These components provide visual feedback while SWR is loading data
 */

// Basic skeleton loader for simple content
export const ContentSkeleton: React.FC<{
  lines?: number;
  height?: number;
  width?: string | number;
}> = ({ lines = 3, height = 20, width = "100%" }) => (
  <Stack spacing={1} data-testid="skeleton-loader">
    {Array.from({ length: lines }).map((_, index) => (
      <Skeleton
        key={index}
        variant="text"
        height={height}
        width={index === lines - 1 ? "60%" : width}
        data-testid={`skeleton-line-${index}`}
      />
    ))}
  </Stack>
);

// Session list skeleton loader
export const SessionListSkeleton: React.FC<{ count?: number }> = ({
  count = 5,
}) => {
  const theme = useTheme();

  return (
    <Stack spacing={1} sx={{ p: 1 }} data-testid="session-list-skeleton">
      {Array.from({ length: count }).map((_, index) => (
        <Box
          key={index}
          sx={{
            display: "flex",
            alignItems: "center",
            p: 1,
            bgcolor: "background.paper",
            border: 1,
            borderColor: "divider",
            borderRadius: `${theme.tokens.radius.lg}px`,
          }}
          data-testid={`session-skeleton-${index}`}
        >
          <Skeleton
            variant="circular"
            width={32}
            height={32}
            sx={{ mr: 2 }}
            data-testid={`session-avatar-skeleton-${index}`}
          />
          <Box sx={{ flex: 1 }}>
            <Skeleton
              variant="text"
              width="80%"
              height={20}
              data-testid={`session-title-skeleton-${index}`}
            />
            <Skeleton
              variant="text"
              width="40%"
              height={16}
              data-testid={`session-subtitle-skeleton-${index}`}
            />
          </Box>
          <Skeleton
            variant="text"
            width={60}
            height={16}
            data-testid={`session-time-skeleton-${index}`}
          />
        </Box>
      ))}
    </Stack>
  );
};

// Chat interface skeleton loader
export const ChatInterfaceSkeleton: React.FC = () => {
  const theme = useTheme();

  return (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column" }}>
      {/* Header skeleton */}
      <Box
        sx={{ p: responsive.padding, borderBottom: 1, borderColor: "divider" }}
      >
        <Skeleton variant="text" width="30%" height={24} />
        <Skeleton variant="text" width="60%" height={16} />
      </Box>

      {/* Messages skeleton */}
      <Box sx={{ flex: 1, p: responsive.padding, overflow: "hidden" }}>
        <Stack spacing={2}>
          {Array.from({ length: 4 }).map((_, index) => (
            <Box
              key={index}
              sx={{
                display: "flex",
                justifyContent: index % 2 === 0 ? "flex-end" : "flex-start",
                width: "100%",
              }}
            >
              <Card
                variant="outlined"
                sx={{
                  width: "90%",
                  bgcolor:
                    index % 2 === 0 ? "primary.main" : "background.paper",
                  borderRadius: `${theme.tokens.radius.lg}px`,
                }}
              >
                <CardContent sx={{ p: 1.5, "&:last-child": { pb: 1.5 } }}>
                  <ContentSkeleton lines={3} height={16} />
                </CardContent>
              </Card>
            </Box>
          ))}
        </Stack>
      </Box>

      {/* Input skeleton */}
      <Box sx={{ p: responsive.padding, borderTop: 1, borderColor: "divider" }}>
        <Skeleton variant="rectangular" height={56} sx={{ borderRadius: 1 }} />
      </Box>
    </Box>
  );
};

// CV preview skeleton loader
export const CvPreviewSkeleton: React.FC = () => (
  <Box sx={{ p: responsive.paddingLarge }}>
    {/* Header section */}
    <Box sx={{ mb: 3 }}>
      <Skeleton variant="text" width="40%" height={32} />
      <Skeleton variant="text" width="60%" height={20} />
      <Skeleton variant="text" width="50%" height={20} />
    </Box>

    {/* Content sections */}
    <Stack spacing={3}>
      {Array.from({ length: 4 }).map((_, sectionIndex) => (
        <Box key={sectionIndex}>
          <Skeleton variant="text" width="25%" height={24} sx={{ mb: 1 }} />
          <Stack spacing={1}>
            {Array.from({ length: 2 }).map((_, itemIndex) => (
              <Box key={itemIndex} sx={{ pl: 2 }}>
                <Skeleton variant="text" width="80%" height={20} />
                <Skeleton variant="text" width="90%" height={16} />
                <Skeleton variant="text" width="60%" height={16} />
              </Box>
            ))}
          </Stack>
        </Box>
      ))}
    </Stack>
  </Box>
);

// Profile form skeleton loader
export const ProfileFormSkeleton: React.FC = () => (
  <Stack spacing={3} sx={{ p: responsive.padding }}>
    {Array.from({ length: 6 }).map((_, index) => (
      <Box key={index}>
        <Skeleton variant="text" width="30%" height={20} sx={{ mb: 1 }} />
        <Skeleton variant="rectangular" height={56} sx={{ borderRadius: 1 }} />
      </Box>
    ))}
  </Stack>
);

// Data grid skeleton loader
export const DataGridSkeleton: React.FC<{
  rows?: number;
  columns?: number;
}> = ({ rows = 5, columns = 4 }) => (
  <Box sx={{ width: "100%" }}>
    {/* Header */}
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: `repeat(${columns}, 1fr)`,
        gap: 2,
        p: responsive.padding,
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      {Array.from({ length: columns }).map((_, index) => (
        <Skeleton key={index} variant="text" height={20} />
      ))}
    </Box>

    {/* Rows */}
    {Array.from({ length: rows }).map((_, rowIndex) => (
      <Box
        key={rowIndex}
        sx={{
          display: "grid",
          gridTemplateColumns: `repeat(${columns}, 1fr)`,
          gap: 2,
          p: responsive.padding,
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        {Array.from({ length: columns }).map((_, colIndex) => (
          <Skeleton key={colIndex} variant="text" height={16} />
        ))}
      </Box>
    ))}
  </Box>
);

// Card list skeleton loader
export const CardListSkeleton: React.FC<{ count?: number }> = ({
  count = 3,
}) => {
  const theme = useTheme();

  return (
    <Stack spacing={2}>
      {Array.from({ length: count }).map((_, index) => (
        <Card key={index} variant="outlined" sx={{ borderRadius: `${theme.tokens.radius.lg}px` }}>
          <CardContent>
            <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
              <Skeleton
                variant="circular"
                width={40}
                height={40}
                sx={{ mr: 2 }}
              />
              <Box sx={{ flex: 1 }}>
                <Skeleton variant="text" width="60%" height={20} />
                <Skeleton variant="text" width="40%" height={16} />
              </Box>
            </Box>
            <ContentSkeleton lines={3} />
          </CardContent>
        </Card>
      ))}
    </Stack>
  );
};

// Generic loading overlay
export const LoadingOverlay: React.FC<{
  children?: React.ReactNode;
  message?: string;
}> = ({ children, message }) => {
  const t = useTranslations("common");
  return (
    <Box
      sx={{
        position: "relative",
        minHeight: 200,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
      }}
    >
      {children || (
        <>
          <Skeleton variant="circular" width={60} height={60} sx={{ mb: 2 }} />
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {message ?? t("ui.loading")}
          </Typography>
        </>
      )}
    </Box>
  );
};
