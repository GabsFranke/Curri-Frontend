/**
 * BulkActionDialog Component
 *
 * Confirmation dialog for bulk draft actions (Accept All / Reject All).
 * Shows progress indicator and detailed error reporting for partial failures.
 *
 * Features:
 * - Confirmation before bulk action
 * - Progress indicator during operation
 * - Detailed error reporting for partial failures
 * - Success/failure summary
 *
 */

"use client";

import React from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  LinearProgress,
  Alert,
  AlertTitle,
  List,
  ListItem,
  ListItemText,
  Chip,
  Stack,
  Divider,
  useTheme,
  alpha,
} from "@mui/material";
import {
  CheckCircle as CheckCircleIcon,
  Error as ErrorIcon,
  Warning as WarningIcon,
} from "@mui/icons-material";

// ==================== TYPES ====================

export type BulkActionType = "accept" | "reject";

export interface BulkActionResult {
  success: boolean;
  successCount: number;
  failureCount: number;
  errors: Array<{
    itemId: string;
    itemTitle: string;
    error: string;
  }>;
}

export interface BulkActionDialogProps {
  /** Whether the dialog is open */
  open: boolean;

  /** Action type (accept or reject) */
  actionType: BulkActionType;

  /** Number of items to process */
  itemCount: number;

  /** Section name for display */
  sectionName: string;

  /** Whether the action is in progress */
  loading?: boolean;

  /** Progress (0-100) */
  progress?: number;

  /** Result of the bulk action (if completed) */
  result?: BulkActionResult | null;

  /** Callback when user confirms the action */
  onConfirm: () => void;

  /** Callback when user cancels or closes the dialog */
  onClose: () => void;
}

// ==================== COMPONENT ====================

/**
 * BulkActionDialog Component
 *
 * Confirmation dialog for bulk draft actions with progress tracking.
 */
export const BulkActionDialog: React.FC<BulkActionDialogProps> = ({
  open,
  actionType,
  itemCount,
  sectionName,
  loading = false,
  progress = 0,
  result = null,
  onConfirm,
  onClose,
}) => {
  const theme = useTheme();

  // Determine dialog state
  const isConfirming = !loading && !result;
  const isProcessing = loading;
  const isComplete = !loading && result !== null;

  // Action labels
  const actionLabel = actionType === "accept" ? "Accept" : "Reject";
  const actionVerb = actionType === "accept" ? "accepting" : "rejecting";
  const actionPastTense = actionType === "accept" ? "accepted" : "rejected";

  // Color scheme based on action type
  const actionColor = actionType === "accept" ? "success" : "error";

  // Render confirmation state
  const renderConfirmation = () => (
    <>
      <DialogTitle>{actionLabel} All Drafts</DialogTitle>

      <DialogContent>
        <Stack spacing={2}>
          <Alert severity="warning">
            <AlertTitle>Are you sure?</AlertTitle>
            You are about to {actionVerb} {itemCount} draft{" "}
            {itemCount === 1 ? "item" : "items"} in {sectionName}.
            {actionType === "reject" && " This action cannot be undone."}
          </Alert>

          <Typography variant="body2" color="text.secondary">
            {actionType === "accept"
              ? "All draft items will be promoted to active and become part of your profile."
              : "All draft items will be permanently deleted."}
          </Typography>
        </Stack>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button
          onClick={onConfirm}
          variant="contained"
          color={actionColor}
          disabled={loading}
        >
          {actionLabel} All
        </Button>
      </DialogActions>
    </>
  );

  // Render processing state
  const renderProcessing = () => (
    <>
      <DialogTitle>{actionLabel}ing Drafts...</DialogTitle>

      <DialogContent>
        <Stack spacing={3}>
          <Box>
            <Stack direction="row" justifyContent="space-between" mb={1}>
              <Typography variant="body2" color="text.secondary">
                Processing {itemCount} {itemCount === 1 ? "item" : "items"}...
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                {Math.round(progress)}%
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={progress}
              sx={{
                height: 8,
                borderRadius: 1,
                bgcolor: alpha(theme.palette[actionColor].main, 0.1),
                "& .MuiLinearProgress-bar": {
                  bgcolor: theme.palette[actionColor].main,
                },
              }}
            />
          </Box>

          <Box sx={{ 
            p: 1.5,
            borderRadius: 1,
            bgcolor: alpha(theme.palette.info.main, 0.05),
            border: `1px solid ${alpha(theme.palette.info.main, 0.2)}`
          }}>
            <Typography variant="body2" color="text.secondary">
              Please wait while we process your request. This may take a moment.
            </Typography>
          </Box>
        </Stack>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose} disabled>
          Close
        </Button>
      </DialogActions>
    </>
  );

  // Render complete state
  const renderComplete = () => {
    if (!result) return null;

    const hasErrors = result.failureCount > 0;
    const allFailed = result.successCount === 0;
    const partialSuccess = result.successCount > 0 && result.failureCount > 0;

    return (
      <>
        <DialogTitle>
          {allFailed
            ? "Operation Failed"
            : hasErrors
            ? "Partial Success"
            : "Success"}
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2}>
            {/* Summary Message */}
            {allFailed ? (
              <Box sx={{ 
                display: 'flex', 
                alignItems: 'flex-start', 
                gap: 1.5, 
                p: 2,
                borderRadius: 1,
                bgcolor: alpha(theme.palette.error.main, 0.05),
                border: `1px solid ${alpha(theme.palette.error.main, 0.2)}`
              }}>
                <ErrorIcon sx={{ fontSize: '1.5rem', color: 'error.main', mt: 0.25 }} />
                <Box>
                  <Typography variant="body2" fontWeight={600} color="error.main" gutterBottom>
                    All items failed
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Failed to {actionVerb} all {itemCount}{" "}
                    {itemCount === 1 ? "item" : "items"}.
                  </Typography>
                </Box>
              </Box>
            ) : partialSuccess ? (
              <Box sx={{ 
                display: 'flex', 
                alignItems: 'flex-start', 
                gap: 1.5, 
                p: 2,
                borderRadius: 1,
                bgcolor: alpha(theme.palette.warning.main, 0.05),
                border: `1px solid ${alpha(theme.palette.warning.main, 0.2)}`
              }}>
                <WarningIcon sx={{ fontSize: '1.5rem', color: 'warning.main', mt: 0.25 }} />
                <Box>
                  <Typography variant="body2" fontWeight={600} color="warning.dark" gutterBottom>
                    Partial success
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Successfully {actionPastTense} {result.successCount} of{" "}
                    {itemCount} {itemCount === 1 ? "item" : "items"}.
                    {result.failureCount}{" "}
                    {result.failureCount === 1 ? "item" : "items"} failed.
                  </Typography>
                </Box>
              </Box>
            ) : (
              <Box sx={{ 
                display: 'flex', 
                alignItems: 'flex-start', 
                gap: 1.5, 
                p: 2,
                borderRadius: 1,
                bgcolor: alpha(theme.palette.success.main, 0.05),
                border: `1px solid ${alpha(theme.palette.success.main, 0.2)}`
              }}>
                <CheckCircleIcon sx={{ fontSize: '1.5rem', color: 'success.main', mt: 0.25 }} />
                <Box>
                  <Typography variant="body2" fontWeight={600} color="success.dark" gutterBottom>
                    All items {actionPastTense}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Successfully {actionPastTense} all {itemCount}{" "}
                    {itemCount === 1 ? "item" : "items"}.
                  </Typography>
                </Box>
              </Box>
            )}

            {/* Success/Failure Counts */}
            <Stack direction="row" spacing={2} justifyContent="center">
              <Chip
                icon={<CheckCircleIcon />}
                label={`${result.successCount} succeeded`}
                color="success"
                variant="outlined"
              />
              {hasErrors && (
                <Chip
                  icon={<ErrorIcon />}
                  label={`${result.failureCount} failed`}
                  color="error"
                  variant="outlined"
                />
              )}
            </Stack>

            {/* Error Details */}
            {hasErrors && result.errors.length > 0 && (
              <>
                <Divider />

                <Box>
                  <Typography variant="subtitle2" gutterBottom fontWeight={600}>
                    Failed Items:
                  </Typography>

                  <List dense disablePadding>
                    {result.errors.map((error, index) => (
                      <ListItem
                        key={error.itemId}
                        sx={{
                          bgcolor: alpha(theme.palette.error.main, 0.05),
                          borderRadius: 1,
                          mb: 1,
                          border: "1px solid",
                          borderColor: alpha(theme.palette.error.main, 0.2),
                        }}
                      >
                        <ListItemText
                          primary={
                            <Typography variant="body2" fontWeight={600}>
                              {error.itemTitle || `Item ${index + 1}`}
                            </Typography>
                          }
                          secondary={
                            <Typography variant="caption" color="error">
                              {error.error}
                            </Typography>
                          }
                        />
                      </ListItem>
                    ))}
                  </List>
                </Box>
              </>
            )}
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button onClick={onClose} variant="contained">
            Close
          </Button>
        </DialogActions>
      </>
    );
  };

  return (
    <Dialog
      open={open}
      onClose={isProcessing ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      disableEscapeKeyDown={isProcessing}
    >
      {isConfirming && renderConfirmation()}
      {isProcessing && renderProcessing()}
      {isComplete && renderComplete()}
    </Dialog>
  );
};

export default BulkActionDialog;
