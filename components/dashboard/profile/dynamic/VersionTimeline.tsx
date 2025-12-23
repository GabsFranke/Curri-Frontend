"use client";

import React, { useState } from "react";
import {
  Box,
  Chip,
  Collapse,
  IconButton,
  Stack,
  Typography,
  Button,
  Tooltip,
  useTheme,
  useMediaQuery,
  alpha,
} from "@mui/material";
import {
  ExpandMore as ExpandMoreIcon,
  ExpandLess as ExpandLessIcon,
  Person as PersonIcon,
  SmartToy as SmartToyIcon,
  FileDownload as ImportIcon,
  Restore as RestoreIcon,
  CheckCircle as CheckCircleIcon,
} from "@mui/icons-material";
import { formatDistanceToNow } from "date-fns";
import { useUserSettingsStore } from "@/store/userSettingsStore";

// Types based on backend ProfileItemVersion
export interface ItemVersion {
  id: string;
  version: number;
  created_by: "USER" | "AGENT" | "IMPORT";
  created_at: Date | string;
  status: "ACTIVE" | "DRAFT" | "SUPERSEDED" | "ARCHIVED";
  user_approved: boolean;
  user_edited: boolean;
}

export interface VersionTimelineProps {
  versions: ItemVersion[];
  currentVersionId: string;
  onRestore?: (versionId: string) => void;
  isRestoring?: boolean;
}

const creatorConfig = {
  USER: {
    icon: PersonIcon,
    label: "You",
    color: "primary" as const,
  },
  AGENT: {
    icon: SmartToyIcon,
    label: "AI",
    color: "info" as const,
  },
  IMPORT: {
    icon: ImportIcon,
    label: "Imported",
    color: "secondary" as const,
  },
};

// Get friendly version label
const getVersionLabel = (version: ItemVersion): string => {
  if (version.status === "ACTIVE") {
    return "Current";
  } else if (version.status === "DRAFT") {
    return version.created_by === "AGENT" ? "AI Suggestion" : "Your Draft";
  } else {
    return "Previous";
  }
};

export const VersionTimeline: React.FC<VersionTimelineProps> = ({
  versions,
  currentVersionId,
  onRestore,
  isRestoring = false,
}) => {
  const [expanded, setExpanded] = useState(false);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  // Get advanced mode from global settings
  const { advancedMode } = useUserSettingsStore();

  // Sort versions by version number descending (newest first)
  const sortedVersions = [...versions].sort((a, b) => b.version - a.version);

  const handleToggle = () => {
    setExpanded(!expanded);
  };

  const handleRestore = (versionId: string) => {
    if (onRestore && versionId !== currentVersionId) {
      onRestore(versionId);
    }
  };

  const formatTimestamp = (timestamp: Date | string) => {
    const date =
      typeof timestamp === "string" ? new Date(timestamp) : timestamp;
    return formatDistanceToNow(date, { addSuffix: true });
  };

  const getCreatorBadge = (version: ItemVersion) => {
    const config = creatorConfig[version.created_by];
    const Icon = config.icon;

    return (
      <Chip
        icon={<Icon sx={{ fontSize: "0.875rem" }} />}
        label={config.label}
        size="small"
        color={config.color}
        sx={{
          height: 22,
          fontSize: "0.75rem",
          fontWeight: 500,
          "& .MuiChip-icon": {
            marginLeft: "6px",
          },
        }}
      />
    );
  };

  const isCurrentVersion = (versionId: string) =>
    versionId === currentVersionId;

  // Don't show timeline if only one version
  if (versions.length <= 1) {
    return null;
  }

  // Don't show timeline if advanced mode is disabled
  if (!advancedMode) {
    return null;
  }

  return (
    <Box
      sx={{
        borderTop: 1,
        borderColor: "divider",
        pt: 2,
        mt: 2,
      }}
    >
      {/* Header with version count and expand/collapse */}
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{ mb: expanded ? 2 : 0 }}
      >
        <Stack direction="row" alignItems="center" spacing={1}>
          <Typography variant="body2" color="text.secondary" fontWeight={500}>
            Version History
          </Typography>
          <Chip
            label={versions.length}
            size="small"
            sx={{
              height: 20,
              fontSize: "0.75rem",
              fontWeight: 600,
              bgcolor: alpha(theme.palette.primary.main, 0.1),
              color: "primary.main",
            }}
          />
        </Stack>
        <IconButton
          size="small"
          onClick={handleToggle}
          aria-label={
            expanded ? "Collapse version history" : "Expand version history"
          }
          aria-expanded={expanded}
        >
          {expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
        </IconButton>
      </Stack>

      {/* Timeline */}
      <Collapse in={expanded}>
        <Box
          sx={{
            position: "relative",
            ...(isMobile && {
              overflowX: "auto",
              overflowY: "hidden",
              pb: 1,
              // Enable horizontal scroll on mobile
              "&::-webkit-scrollbar": {
                height: 6,
              },
              "&::-webkit-scrollbar-track": {
                bgcolor: alpha(theme.palette.divider, 0.1),
                borderRadius: 3,
              },
              "&::-webkit-scrollbar-thumb": {
                bgcolor: alpha(theme.palette.text.secondary, 0.3),
                borderRadius: 3,
                "&:hover": {
                  bgcolor: alpha(theme.palette.text.secondary, 0.5),
                },
              },
            }),
          }}
        >
          <Stack
            direction={isMobile ? "row" : "column"}
            spacing={isMobile ? 3 : 2}
            sx={{
              ...(isMobile && {
                minWidth: "max-content",
                px: 1,
              }),
            }}
          >
            {sortedVersions.map((version, index) => {
              const isCurrent = isCurrentVersion(version.id);
              const canRestore = !isCurrent && version.status !== "ARCHIVED";

              return (
                <Box
                  key={version.id}
                  sx={{
                    position: "relative",
                    ...(isMobile && {
                      minWidth: 200,
                    }),
                  }}
                >
                  <Stack
                    direction="row"
                    spacing={2}
                    alignItems="flex-start"
                    sx={{
                      p: 1.5,
                      borderRadius: 1.5,
                      border: 1,
                      borderColor: isCurrent
                        ? "primary.main"
                        : alpha(theme.palette.divider, 0.5),
                      bgcolor: isCurrent
                        ? alpha(theme.palette.primary.main, 0.05)
                        : "background.paper",
                      transition: "all 0.2s ease-in-out",
                      "&:hover": {
                        borderColor: isCurrent ? "primary.main" : "divider",
                        boxShadow: isCurrent
                          ? `0 0 0 2px ${alpha(
                              theme.palette.primary.main,
                              0.1
                            )}`
                          : "none",
                      },
                    }}
                  >
                    {/* Version dot */}
                    <Box
                      sx={{
                        width: 32,
                        height: 32,
                        borderRadius: "50%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        bgcolor: isCurrent
                          ? "primary.main"
                          : alpha(theme.palette.text.secondary, 0.1),
                        color: isCurrent
                          ? "primary.contrastText"
                          : "text.secondary",
                        fontWeight: 600,
                        fontSize: "0.875rem",
                        flexShrink: 0,
                        position: "relative",
                      }}
                    >
                      {isCurrent && (
                        <CheckCircleIcon
                          sx={{
                            position: "absolute",
                            top: -4,
                            right: -4,
                            fontSize: "1rem",
                            color: "success.main",
                            bgcolor: "background.paper",
                            borderRadius: "50%",
                          }}
                        />
                      )}
                      {version.version}
                    </Box>

                    {/* Version details */}
                    <Stack spacing={1} flex={1} minWidth={0}>
                      <Stack
                        direction="row"
                        alignItems="center"
                        spacing={1}
                        flexWrap="wrap"
                      >
                        <Chip
                          label={getVersionLabel(version)}
                          size="small"
                          color={isCurrent ? "primary" : "default"}
                          sx={{
                            height: 22,
                            fontSize: "0.75rem",
                            fontWeight: 600,
                          }}
                        />
                        {getCreatorBadge(version)}
                        {version.user_edited && (
                          <Chip
                            label="Customized"
                            size="small"
                            variant="outlined"
                            sx={{
                              height: 22,
                              fontSize: "0.75rem",
                            }}
                          />
                        )}
                      </Stack>

                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: "block" }}
                      >
                        {formatTimestamp(version.created_at)}
                      </Typography>

                      {/* Restore button */}
                      {canRestore && onRestore && (
                        <Tooltip title="Restore this version">
                          <span>
                            <Button
                              size="small"
                              startIcon={<RestoreIcon />}
                              onClick={() => handleRestore(version.id)}
                              disabled={isRestoring}
                              sx={{
                                alignSelf: "flex-start",
                                fontSize: "0.75rem",
                                textTransform: "none",
                                minHeight: 28,
                              }}
                            >
                              Restore
                            </Button>
                          </span>
                        </Tooltip>
                      )}
                    </Stack>
                  </Stack>

                  {/* Connector line (desktop only, not for last item) */}
                  {!isMobile && index < sortedVersions.length - 1 && (
                    <Box
                      sx={{
                        position: "absolute",
                        left: 15,
                        top: "100%",
                        width: 2,
                        height: 16,
                        bgcolor: alpha(theme.palette.divider, 0.5),
                      }}
                    />
                  )}
                </Box>
              );
            })}
          </Stack>
        </Box>
      </Collapse>
    </Box>
  );
};
