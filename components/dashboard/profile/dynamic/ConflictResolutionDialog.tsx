/**
 * ConflictResolutionDialog Component
 *
 * Dialog for resolving conflicts when multiple draft versions exist for the same item.
 * Shows all conflicting versions and allows the user to choose which one to keep.
 *
 * Features:
 * - Display all conflicting draft versions
 * - Show active version for comparison
 * - Field-by-field comparison view
 * - Choose which version to keep
 * - Support manual merge option (future enhancement)
 *
 */

"use client";

import React, { useState, useMemo } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  Stack,
  Chip,
  Card,
  CardContent,
  CardActions,
  Radio,
  RadioGroup,
  FormControlLabel,
  Divider,
  useTheme,
  useMediaQuery,
  CircularProgress,
  alpha,
  IconButton,
} from "@mui/material";
import {
  Warning as WarningIcon,
  Close as CloseIcon,
  Check as CheckIcon,
} from "@mui/icons-material";

import { ItemVersion, SectionSchema } from "@/types/profile-schema.types";
import { DynamicFieldView } from "./DynamicFieldView";
import { CREATOR_BADGE_CONFIG } from "./draftVisualStates";
import logger from "@/lib/logger";

export interface ConflictResolutionDialogProps<
  T extends Record<string, unknown> = Record<string, unknown>
> {
  /** Whether the dialog is open */
  open: boolean;

  /** Callback when dialog is closed */
  onClose: () => void;

  /** Canonical item ID */
  canonicalId: string;

  /** Active version (if any) */
  activeVersion: ItemVersion<T> | null;

  /** Conflicting draft versions */
  conflictingVersions: ItemVersion<T>[];

  /** Section schema for field definitions */
  schema: SectionSchema<T>;

  /** Callback when a version is chosen */
  onResolve: (chosenVersionId: string) => Promise<void>;

  /** Whether resolution is in progress */
  resolving?: boolean;
}

/**
 * ConflictResolutionDialog Component
 *
 * Allows users to resolve conflicts by choosing one of the conflicting versions.
 */
export const ConflictResolutionDialog = <T extends Record<string, unknown>>({
  open,
  onClose,
  activeVersion,
  conflictingVersions,
  schema,
  onResolve,
  resolving = false,
}: ConflictResolutionDialogProps<T>) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [selectedVersionId, setSelectedVersionId] = useState<string | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  // Auto-select first conflicting version on mount
  React.useEffect(() => {
    if (conflictingVersions.length > 0 && !selectedVersionId) {
      setSelectedVersionId(conflictingVersions[0].id);
    }
  }, [conflictingVersions, selectedVersionId]);

  // Get selected version
  const _selectedVersion = useMemo(() => {
    return conflictingVersions.find((v) => v.id === selectedVersionId) || null;
  }, [conflictingVersions, selectedVersionId]);

  // Handle resolve
  const handleResolve = async () => {
    if (!selectedVersionId) {
      setError("Please select a version to keep");
      return;
    }

    setError(null);

    try {
      await onResolve(selectedVersionId);
      onClose();
    } catch (err) {
      logger.error("[ConflictResolutionDialog] Error resolving conflict:", err);
      setError(
        err instanceof Error ? err.message : "Failed to resolve conflict"
      );
    }
  };

  // Handle close
  const handleClose = () => {
    if (!resolving) {
      setError(null);
      onClose();
    }
  };

  // Render creator badge
  const renderCreatorBadge = (version: ItemVersion<T>) => {
    const config = CREATOR_BADGE_CONFIG[version.created_by];
    const Icon = config.icon;

    return (
      <Chip
        icon={<Icon sx={{ fontSize: "0.875rem" }} />}
        label={config.label}
        size="small"
        color={config.color}
        variant="outlined"
        sx={{ height: 22, fontSize: "0.75rem" }}
      />
    );
  };

  // Render version card
  const renderVersionCard = (version: ItemVersion<T>, isSelected: boolean) => {
    const cardTitle = schema.cardTitle
      ? schema.cardTitle(version.data)
      : "Untitled";
    const cardSubtitle = schema.cardSubtitle
      ? schema.cardSubtitle(version.data)
      : undefined;
    const cardSummary = schema.cardSummary
      ? schema.cardSummary(version.data)
      : undefined;

    return (
      <Card
        key={version.id}
        sx={{
          border: isSelected
            ? `2px solid ${theme.palette.primary.main}`
            : `1px solid ${theme.palette.divider}`,
          backgroundColor: isSelected
            ? alpha(theme.palette.primary.main, 0.05)
            : "background.paper",
          cursor: "pointer",
          transition: "all 0.2s ease-in-out",
          "&:hover": {
            borderColor: theme.palette.primary.main,
            boxShadow: theme.shadows[2],
          },
        }}
        onClick={() => setSelectedVersionId(version.id)}
      >
        <CardContent>
          {/* Header */}
          <Stack
            direction="row"
            alignItems="flex-start"
            justifyContent="space-between"
            spacing={2}
            mb={2}
          >
            <Box flex={1} minWidth={0}>
              <Typography variant="h6" component="h4" gutterBottom noWrap>
                {cardTitle}
              </Typography>
              {cardSubtitle && (
                <Typography
                  variant="body2"
                  color="text.secondary"
                  gutterBottom
                  noWrap
                >
                  {cardSubtitle}
                </Typography>
              )}
              {cardSummary && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  display="block"
                >
                  {cardSummary}
                </Typography>
              )}
            </Box>

            <Stack direction="row" spacing={0.5} flexShrink={0}>
              {renderCreatorBadge(version)}
            </Stack>
          </Stack>

          {/* Version info */}
          <Typography
            variant="caption"
            color="text.secondary"
            display="block"
            mb={1}
          >
            Version {version.version} •{" "}
            {new Date(version.created_at).toLocaleString()}
          </Typography>

          {/* Fields preview */}
          <Stack spacing={1} mt={2}>
            {schema.fields
              .filter((field) => field.showInCard !== false)
              .slice(0, 3) // Show first 3 fields
              .map((field) => (
                <Box key={field.key}>
                  <DynamicFieldView
                    field={field}
                    value={version.data[field.key]}
                    compact
                  />
                </Box>
              ))}
          </Stack>
        </CardContent>

        <CardActions sx={{ px: 2, pb: 2, pt: 0 }}>
          <FormControlLabel
            value={version.id}
            control={<Radio checked={isSelected} />}
            label="Choose this version"
            sx={{ width: "100%" }}
          />
        </CardActions>
      </Card>
    );
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      fullScreen={isMobile}
      aria-labelledby="conflict-resolution-dialog-title"
    >
      <DialogTitle id="conflict-resolution-dialog-title">
        <Stack direction="row" alignItems="center" spacing={1}>
          <WarningIcon color="error" />
          <Typography variant="h6" component="span">
            Resolve Conflict
          </Typography>
        </Stack>
      </DialogTitle>

      <DialogContent dividers>
        {/* Explanation */}
        <Box sx={{ 
          display: 'flex', 
          alignItems: 'flex-start', 
          gap: 1.5, 
          p: 2,
          mb: 3,
          borderRadius: 1,
          bgcolor: alpha(theme.palette.warning.main, 0.05),
          border: `1px solid ${alpha(theme.palette.warning.main, 0.2)}`
        }}>
          <WarningIcon sx={{ fontSize: '1.5rem', color: 'warning.main', mt: 0.25 }} />
          <Box>
            <Typography variant="body2" fontWeight={600} color="warning.dark" gutterBottom>
              Multiple versions exist for this item
            </Typography>
            <Typography variant="body2" color="text.secondary">
              This happens when both you and the AI agent make changes to the same
              item. Please choose which version you want to keep. The other
              versions will be discarded.
            </Typography>
          </Box>
        </Box>

        {/* Error */}
        {error && (
          <Box sx={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: 1.5, 
            p: 1.5,
            mb: 2,
            borderRadius: 1,
            bgcolor: alpha(theme.palette.error.main, 0.05),
            border: `1px solid ${alpha(theme.palette.error.main, 0.2)}`
          }}>
            <Typography variant="body2" color="error.main" sx={{ flex: 1 }}>
              {error}
            </Typography>
            <IconButton size="small" onClick={() => setError(null)}>
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        )}

        {/* Active version (for reference) */}
        {activeVersion && (
          <Box mb={3}>
            <Typography variant="subtitle2" color="text.secondary" gutterBottom>
              Current Active Version (for reference)
            </Typography>
            <Card variant="outlined">
              <CardContent>
                <Stack
                  direction="row"
                  alignItems="flex-start"
                  justifyContent="space-between"
                  spacing={2}
                >
                  <Box flex={1} minWidth={0}>
                    <Typography
                      variant="body1"
                      fontWeight={600}
                      gutterBottom
                      noWrap
                    >
                      {schema.cardTitle
                        ? schema.cardTitle(activeVersion.data)
                        : "Untitled"}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Version {activeVersion.version} •{" "}
                      {new Date(activeVersion.created_at).toLocaleString()}
                    </Typography>
                  </Box>
                  {renderCreatorBadge(activeVersion)}
                </Stack>
              </CardContent>
            </Card>
          </Box>
        )}

        <Divider sx={{ my: 2 }} />

        {/* Conflicting versions */}
        <Typography variant="subtitle2" color="text.secondary" gutterBottom>
          Conflicting Versions ({conflictingVersions.length})
        </Typography>
        <Typography variant="body2" color="text.secondary" paragraph>
          Select the version you want to keep:
        </Typography>

        <RadioGroup
          value={selectedVersionId || ""}
          onChange={(e) => setSelectedVersionId(e.target.value)}
        >
          <Stack spacing={2}>
            {conflictingVersions.map((version) =>
              renderVersionCard(version, version.id === selectedVersionId)
            )}
          </Stack>
        </RadioGroup>

        {/* Future: Manual merge option */}
        {/* <Box mt={3}>
          <Button
            variant="outlined"
            startIcon={<CompareIcon />}
            fullWidth
            disabled
          >
            Manual Merge (Coming Soon)
          </Button>
          <Typography variant="caption" color="text.secondary" display="block" mt={1}>
            Manually combine fields from different versions
          </Typography>
        </Box> */}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button
          onClick={handleClose}
          disabled={resolving}
          startIcon={<CloseIcon />}
        >
          Cancel
        </Button>
        <Button
          onClick={handleResolve}
          variant="contained"
          color="primary"
          disabled={!selectedVersionId || resolving}
          startIcon={resolving ? <CircularProgress size={16} /> : <CheckIcon />}
        >
          {resolving ? "Resolving..." : "Keep Selected Version"}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ConflictResolutionDialog;
