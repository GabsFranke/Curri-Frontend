/**
 * SkillsCompareView Component
 * 
 * Side-by-side comparison view for reviewing AI-suggested changes to skills.
 * Shows active (current) vs draft (AI suggested) in a clear diff format.
 */

import React, { useMemo, useState } from 'react';
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Typography,
  Button,
  Stack,
  Chip,
  IconButton,
  Checkbox,
  alpha,
  useTheme,
  Tooltip,
} from '@mui/material';
import {
  Check as CheckIcon,
  Close as CloseIcon,
  ArrowBack as ArrowBackIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
} from '@mui/icons-material';
import type { ProfileItem } from '@/types/profile-schema.types';
import type { SkillItem } from '@/config/schemas/skills.schema';

interface SkillsCompareViewProps {
  activeItems: ProfileItem<SkillItem>[];
  draftItems: ProfileItem<SkillItem>[];
  onAccept: (item: ProfileItem<SkillItem>) => Promise<void>;
  onReject: (item: ProfileItem<SkillItem>) => Promise<void>;
  onAcceptAll: () => Promise<void>;
  onRejectAll: () => Promise<void>;
  onBack: () => void;
  loading?: boolean;
}

interface ComparisonRow {
  canonicalId: string;
  active: ProfileItem<SkillItem> | null;
  draft: ProfileItem<SkillItem> | null;
  isNew: boolean;
  hasChanges: boolean;
}

export const SkillsCompareView: React.FC<SkillsCompareViewProps> = ({
  activeItems,
  draftItems,
  onAccept,
  onReject,
  onAcceptAll,
  onRejectAll,
  onBack,
  loading = false,
}) => {
  const theme = useTheme();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());

  // Build comparison rows
  const comparisonRows = useMemo((): ComparisonRow[] => {
    const rowMap = new Map<string, ComparisonRow>();

    // Add active items
    activeItems.forEach((item) => {
      const canonicalId = item.version.canonical_id;
      rowMap.set(canonicalId, {
        canonicalId,
        active: item,
        draft: null,
        isNew: false,
        hasChanges: false,
      });
    });

    // Add/merge drafts
    draftItems.forEach((draft) => {
      const canonicalId = draft.version.canonical_id;
      const existing = rowMap.get(canonicalId);

      if (existing) {
        // Draft for existing item (change)
        existing.draft = draft;
        existing.hasChanges = true;
      } else {
        // New item from AI
        rowMap.set(canonicalId, {
          canonicalId,
          active: null,
          draft,
          isNew: true,
          hasChanges: false,
        });
      }
    });

    // Filter to only show rows with drafts
    return Array.from(rowMap.values()).filter((row) => row.draft !== null);
  }, [activeItems, draftItems]);

  // Check if field has changed
  const hasFieldChanged = (
    active: ProfileItem<SkillItem> | null,
    draft: ProfileItem<SkillItem> | null,
    field: keyof SkillItem
  ): boolean => {
    if (!active || !draft) return false;
    return active.data[field] !== draft.data[field];
  };

  // Handle individual accept/reject
  const handleAccept = async (row: ComparisonRow) => {
    if (!row.draft) return;
    setProcessingIds((prev) => new Set(prev).add(row.canonicalId));
    try {
      await onAccept(row.draft);
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(row.canonicalId);
        return next;
      });
    }
  };

  const handleReject = async (row: ComparisonRow) => {
    if (!row.draft) return;
    setProcessingIds((prev) => new Set(prev).add(row.canonicalId));
    try {
      await onReject(row.draft);
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(row.canonicalId);
        return next;
      });
    }
  };

  // Handle bulk accept/reject selected
  const handleAcceptSelected = async () => {
    const selectedRows = comparisonRows.filter((row) =>
      selectedIds.has(row.canonicalId)
    );
    for (const row of selectedRows) {
      if (row.draft) {
        await onAccept(row.draft);
      }
    }
    setSelectedIds(new Set());
  };

  const handleRejectSelected = async () => {
    const selectedRows = comparisonRows.filter((row) =>
      selectedIds.has(row.canonicalId)
    );
    for (const row of selectedRows) {
      if (row.draft) {
        await onReject(row.draft);
      }
    }
    setSelectedIds(new Set());
  };

  // Selection handlers
  const handleSelectAll = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.checked) {
      setSelectedIds(new Set(comparisonRows.map((row) => row.canonicalId)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectOne = (canonicalId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(canonicalId)) {
        next.delete(canonicalId);
      } else {
        next.add(canonicalId);
      }
      return next;
    });
  };

  const selectedCount = selectedIds.size;
  const isAllSelected = comparisonRows.length > 0 && selectedCount === comparisonRows.length;
  const isSomeSelected = selectedCount > 0 && selectedCount < comparisonRows.length;

  if (comparisonRows.length === 0) {
    return (
      <Box>
        <Button startIcon={<ArrowBackIcon />} onClick={onBack} sx={{ mb: 2 }}>
          Back to Table
        </Button>
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6" color="text.secondary">
            No changes to compare
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            All skills are up to date.
          </Typography>
        </Paper>
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" mb={2}>
        <Button startIcon={<ArrowBackIcon />} onClick={onBack}>
          Back to Table
        </Button>

        <Stack direction="row" spacing={1}>
          {selectedCount > 0 ? (
            <>
              <Typography variant="body2" sx={{ alignSelf: 'center', mr: 1 }}>
                {selectedCount} selected
              </Typography>
              <Button
                size="small"
                variant="contained"
                color="success"
                startIcon={<CheckCircleIcon />}
                onClick={handleAcceptSelected}
                disabled={loading}
              >
                Accept Selected
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="error"
                startIcon={<CancelIcon />}
                onClick={handleRejectSelected}
                disabled={loading}
              >
                Reject Selected
              </Button>
            </>
          ) : (
            <>
              <Button
                size="small"
                variant="contained"
                color="success"
                startIcon={<CheckCircleIcon />}
                onClick={onAcceptAll}
                disabled={loading}
              >
                Accept All
              </Button>
              <Button
                size="small"
                variant="outlined"
                color="error"
                startIcon={<CancelIcon />}
                onClick={onRejectAll}
                disabled={loading}
              >
                Reject All
              </Button>
            </>
          )}
        </Stack>
      </Stack>

      {/* Comparison Table */}
      <TableContainer component={Paper} variant="outlined">
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox
                  indeterminate={isSomeSelected}
                  checked={isAllSelected}
                  onChange={handleSelectAll}
                  disabled={loading}
                />
              </TableCell>
              <TableCell colSpan={3} sx={{ bgcolor: alpha(theme.palette.info.main, 0.08) }}>
                <Typography variant="subtitle2" fontWeight={600}>
                  Active (Current)
                </Typography>
              </TableCell>
              <TableCell colSpan={3} sx={{ bgcolor: alpha(theme.palette.success.main, 0.08) }}>
                <Typography variant="subtitle2" fontWeight={600}>
                  Draft (AI Suggested)
                </Typography>
              </TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
            <TableRow>
              <TableCell padding="checkbox" />
              <TableCell>Skill Name</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Proficiency</TableCell>
              <TableCell>Skill Name</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Proficiency</TableCell>
              <TableCell align="right" />
            </TableRow>
          </TableHead>
          <TableBody>
            {comparisonRows.map((row) => {
              const isProcessing = processingIds.has(row.canonicalId);
              const isSelected = selectedIds.has(row.canonicalId);

              return (
                <TableRow key={row.canonicalId} hover selected={isSelected}>
                  <TableCell padding="checkbox">
                    <Checkbox
                      checked={isSelected}
                      onChange={() => handleSelectOne(row.canonicalId)}
                      disabled={loading || isProcessing}
                    />
                  </TableCell>

                  {/* Active (Current) */}
                  <TableCell
                    sx={{
                      bgcolor: row.isNew
                        ? alpha(theme.palette.grey[500], 0.05)
                        : hasFieldChanged(row.active, row.draft, 'skill_name')
                        ? alpha(theme.palette.error.main, 0.08)
                        : undefined,
                    }}
                  >
                    {row.active ? (
                      <Typography variant="body2">{row.active.data.skill_name}</Typography>
                    ) : (
                      <Typography variant="body2" color="text.disabled" fontStyle="italic">
                        —
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell
                    sx={{
                      bgcolor: row.isNew
                        ? alpha(theme.palette.grey[500], 0.05)
                        : hasFieldChanged(row.active, row.draft, 'category')
                        ? alpha(theme.palette.error.main, 0.08)
                        : undefined,
                    }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      {row.active?.data.category || '—'}
                    </Typography>
                  </TableCell>
                  <TableCell
                    sx={{
                      bgcolor: row.isNew
                        ? alpha(theme.palette.grey[500], 0.05)
                        : hasFieldChanged(row.active, row.draft, 'proficiency')
                        ? alpha(theme.palette.error.main, 0.08)
                        : undefined,
                    }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      {row.active?.data.proficiency || '—'}
                    </Typography>
                  </TableCell>

                  {/* Draft (AI Suggested) */}
                  <TableCell
                    sx={{
                      bgcolor: row.isNew
                        ? alpha(theme.palette.success.main, 0.12)
                        : hasFieldChanged(row.active, row.draft, 'skill_name')
                        ? alpha(theme.palette.success.main, 0.12)
                        : undefined,
                    }}
                  >
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Typography variant="body2" fontWeight={row.isNew ? 600 : 400}>
                        {row.draft?.data.skill_name}
                      </Typography>
                      {row.isNew && (
                        <Chip label="NEW" size="small" color="success" sx={{ height: 18 }} />
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell
                    sx={{
                      bgcolor: row.isNew
                        ? alpha(theme.palette.success.main, 0.12)
                        : hasFieldChanged(row.active, row.draft, 'category')
                        ? alpha(theme.palette.success.main, 0.12)
                        : undefined,
                    }}
                  >
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      fontWeight={
                        hasFieldChanged(row.active, row.draft, 'category') ? 600 : 400
                      }
                    >
                      {row.draft?.data.category || '—'}
                    </Typography>
                  </TableCell>
                  <TableCell
                    sx={{
                      bgcolor: row.isNew
                        ? alpha(theme.palette.success.main, 0.12)
                        : hasFieldChanged(row.active, row.draft, 'proficiency')
                        ? alpha(theme.palette.success.main, 0.12)
                        : undefined,
                    }}
                  >
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      fontWeight={
                        hasFieldChanged(row.active, row.draft, 'proficiency') ? 600 : 400
                      }
                    >
                      {row.draft?.data.proficiency || '—'}
                    </Typography>
                  </TableCell>

                  {/* Actions */}
                  <TableCell align="right">
                    <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                      <Tooltip title="Accept">
                        <span>
                          <IconButton
                            size="small"
                            color="success"
                            onClick={() => handleAccept(row)}
                            disabled={loading || isProcessing}
                          >
                            <CheckIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Reject">
                        <span>
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleReject(row)}
                            disabled={loading || isProcessing}
                          >
                            <CloseIcon fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Summary */}
      <Box sx={{ mt: 2, textAlign: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          {comparisonRows.filter((r) => r.isNew).length} new skills •{' '}
          {comparisonRows.filter((r) => r.hasChanges).length} changed skills
        </Typography>
      </Box>
    </Box>
  );
};

export default SkillsCompareView;
