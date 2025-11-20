/**
 * DynamicSingleItemCard Component
 * 
 * Specialized card component for single-item profile sections (AboutMe, SkillsSummary).
 * Extends DynamicItemCard functionality but removes delete button and uses full-width layout.
 * 
 * Key Differences from DynamicItemCard:
 * - No delete button (single items cannot be deleted)
 * - Full-width layout (not in a list)
 * - Handles empty state for first-time creation
 * - Simplified action bar (no delete option)
 * 
 * Features:
 * - Three display modes: view, edit, compare
 * - State badges for draft/conflict states
 * - Integrated version timeline
 * - Context-aware action bar
 * - Smooth transitions between modes
 * - Validation before save
 * - Mobile responsive
 * 
 */

"use client";

import React, { useState, useMemo, useCallback } from 'react';
import {
  Box,
  Card,
  CardContent,
  CardActions,
  Typography,
  Button,
  Stack,
  Chip,
  Alert,
  Grid,
  useTheme,
  useMediaQuery,
  alpha,
  CircularProgress,
  Paper,
} from '@mui/material';
import {
  Edit as EditIcon,
  Save as SaveIcon,
  Close as CloseIcon,
  Compare as CompareIcon,
  Check as CheckIcon,
  Warning as WarningIcon,
  Add as AddIcon,
} from '@mui/icons-material';

import {
  ProfileItem,
  SectionSchema,
  ValidationError,
  ItemDisplayMode,
  isDraftItem,
  isAgentCreated,
} from '@/types/profile-schema.types';
import { DynamicFieldInline } from './DynamicFieldInline';
import { VersionTimeline } from './VersionTimeline';
import { DynamicComparisonView } from './DynamicComparisonView';
import { useVersionStore } from '@/store/versionStore';
import { useSnackbar } from '@/hooks/useSnackbar';
import logger from '@/lib/logger';
import ConfirmationDialog from '@/components/common/ConfirmationDialog';
import {
  getStateBadgeConfig,
  getCardStyle,
  getCardHoverStyle,
  determineVisualState,
  getStateAriaLabel,
} from './draftVisualStates';

export interface DynamicSingleItemCardProps<T = Record<string, unknown>> {
  /** Profile item with version metadata (null for empty state) */
  item: ProfileItem<T> | null;
  
  /** Section schema definition */
  schema: SectionSchema<T & Record<string, unknown>>;
  
  /** Callback when item is created (for first-time creation) */
  onCreate?: (data: T) => Promise<void>;
  
  /** Callback when item is updated */
  onUpdate?: (data: T) => Promise<void>;
  
  /** Callback when draft is accepted */
  onAccept?: () => Promise<void>;
  
  /** Callback when draft is rejected */
  onReject?: () => Promise<void>;
  
  /** Callback when conflict is resolved */
  onResolveConflict?: (chosenVersionId: string) => Promise<void>;
  
  /** Whether the card is in a loading state */
  loading?: boolean;
  
  /** Additional CSS class name */
  className?: string;
}

// Creator config is now imported from draftVisualStates

/**
 * DynamicSingleItemCard Component
 * 
 * Renders a single-item profile section card with view, edit, and compare modes.
 * Handles empty state for first-time creation.
 */
export const DynamicSingleItemCard = <T = Record<string, unknown>>({
  item,
  schema,
  onCreate,
  onUpdate,
  onAccept,
  onReject,
  onResolveConflict: _onResolveConflict,
  loading = false,
  className,
}: DynamicSingleItemCardProps<T>) => {
  const theme = useTheme();
  const _isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  
  // Local state
  const [mode, setMode] = useState<ItemDisplayMode>('view');
  const [editedData, setEditedData] = useState<T>(item?.data || ({} as T));
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [showAllFields, setShowAllFields] = useState(false);
  
  // Version store
  const { versionCache } = useVersionStore();
  
  // Snackbar for notifications
  const { showSnackbar } = useSnackbar();
  
  // Get version history from cache
  const versions = useMemo(() => {
    if (!item) return [];
    return versionCache[item.version.canonical_id]?.versions || [];
  }, [versionCache, item]);
  
  // Version history is now loaded in bulk by DynamicSection parent component
  // No need to load individually here
  
  // Determine item state
  const isEmpty = !item;
  const isDraft = item ? isDraftItem(item) : false;
  const isConflict = item?.hasConflicts || false;
  const _isAgentDraft = isDraft && item ? isAgentCreated(item) : false;
  const _isUserDraft = isDraft && item ? !isAgentCreated(item) : false;
  
  // Determine visual state
  const visualState = item ? determineVisualState(
    isDraft,
    isConflict,
    isAgentCreated(item),
    mode === 'edit',
    item.hasDrafts // Pass hasDrafts to show "pending changes" state
  ) : 'active';
  
  // Get default values for empty state
  const getDefaultValues = useCallback((): T => {
    const defaults: Record<string, unknown> = {};
    schema.fields.forEach(field => {
      if (field.defaultValue !== undefined) {
        defaults[field.key] = field.defaultValue;
      } else {
        // Set sensible defaults based on field type
        switch (field.type) {
          case 'text':
          case 'textarea':
          case 'email':
          case 'phone':
          case 'url':
          case 'richText':
            defaults[field.key] = '';
            break;
          case 'number':
            defaults[field.key] = 0;
            break;
          case 'boolean':
            defaults[field.key] = false;
            break;
          case 'highlights':
          case 'multiSelect':
            defaults[field.key] = [];
            break;
          case 'links':
            defaults[field.key] = [];
            break;
          case 'metadata':
            defaults[field.key] = {};
            break;
          case 'dateRange':
            defaults[field.key] = { start_date: '', end_date: '' };
            break;
          default:
            defaults[field.key] = null;
        }
      }
    });
    return defaults as T;
  }, [schema]);
  
  // Validate data
  const validate = useCallback((data: T): ValidationError[] => {
    const errors: ValidationError[] = [];
    
    // Field-level validation
    schema.fields.forEach(field => {
      const value = (data as Record<string, unknown>)[field.key];
      
      // Required validation
      if (field.required && (value === null || value === undefined || value === '')) {
        errors.push({
          field: field.key,
          message: `${field.label} is required`,
          rule: 'required',
        });
      }
      
      // Custom validation rules
      if (field.validation) {
        field.validation.forEach(rule => {
          if (rule.validator && !rule.validator(value)) {
            errors.push({
              field: field.key,
              message: rule.message,
              rule: rule.type,
            });
          }
        });
      }
    });
    
    // Schema-level validation
    if (schema.validate) {
      const schemaErrors = schema.validate(data as T & Record<string, unknown>);
      errors.push(...schemaErrors);
    }
    
    return errors;
  }, [schema]);
  
  // Handle mode changes
  const handleEnterCompareMode = useCallback(() => {
    setMode('compare');
  }, []);
  
  const handleExitCompareMode = useCallback(() => {
    setMode('view');
  }, []);
  
  // Handle field changes (inline editing)
  const handleFieldChange = useCallback(async (fieldKey: string, value: unknown) => {
    if (!item) return;
    
    const newData = {
      ...item.data,
      [fieldKey]: value,
    };
    
    // Only validate the specific field being edited, not the entire item
    // This allows partial completion of items without blocking further edits
    const fieldDef = schema.fields.find(f => f.key === fieldKey);
    if (fieldDef) {
      // Required validation for this field only
      if (fieldDef.required && (value === null || value === undefined || value === '')) {
        const error = `${fieldDef.label} is required`;
        showSnackbar(error, 'warning');
        throw new Error(error);
      }
      
      // Custom validation rules for this field only
      if (fieldDef.validation) {
        for (const rule of fieldDef.validation) {
          if (rule.validator && !rule.validator(value)) {
            showSnackbar(rule.message, 'warning');
            throw new Error(rule.message);
          }
        }
      }
    }
    
    setSaving(true);
    setError(null);
    
    try {
      if (onUpdate) {
        await onUpdate(newData);
      }
      // Clear only errors for this field
      setValidationErrors(prev => prev.filter(e => e.field !== fieldKey));
      showSnackbar('Field updated successfully', 'success');
    } catch (err) {
      logger.error('[DynamicSingleItemCard] Error saving field:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to save changes';
      setError(errorMessage);
      showSnackbar(errorMessage, 'error');
      throw err;
    } finally {
      setSaving(false);
    }
  }, [item, schema.fields, onUpdate, showSnackbar]);
  
  // Handle accept draft
  const handleAccept = useCallback(async () => {
    setSaving(true);
    setError(null);
    
    try {
      if (onAccept) {
        await onAccept();
      }
      showSnackbar('Draft accepted successfully', 'success');
    } catch (err) {
      logger.error('[DynamicSingleItemCard] Error accepting draft:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to accept draft';
      setError(errorMessage);
      showSnackbar(errorMessage, 'error');
    } finally {
      setSaving(false);
    }
  }, [onAccept, showSnackbar]);
  
  // Handle reject draft
  const handleRejectClick = useCallback(() => {
    setShowRejectDialog(true);
  }, []);
  
  const handleRejectConfirm = useCallback(async () => {
    setShowRejectDialog(false);
    setSaving(true);
    setError(null);
    
    try {
      if (onReject) {
        await onReject();
      }
      showSnackbar('Draft rejected successfully', 'success');
    } catch (err) {
      logger.error('[DynamicSingleItemCard] Error rejecting draft:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to reject draft';
      setError(errorMessage);
      showSnackbar(errorMessage, 'error');
    } finally {
      setSaving(false);
    }
  }, [onReject, showSnackbar]);
  
  const handleRejectCancel = useCallback(() => {
    setShowRejectDialog(false);
  }, []);
  
  // Get card styling based on state
  const cardStyle = useMemo(() => {
    return getCardStyle(visualState, theme);
  }, [visualState, theme]);
  
  // Render state badge
  const renderStateBadge = () => {
    const badgeConfig = getStateBadgeConfig(visualState);
    
    if (!badgeConfig) {
      return null;
    }
    
    const Icon = badgeConfig.icon;
    
    return (
      <Chip
        icon={<Icon sx={{ fontSize: '0.875rem' }} />}
        label={badgeConfig.label}
        size="small"
        color={badgeConfig.color}
        variant={badgeConfig.variant}
        sx={{ fontWeight: 600 }}
      />
    );
  };
  
  // Creator badge removed for simplification
  
  // Render action bar based on mode and state
  const renderActionBar = () => {
    // Compare mode
    if (mode === 'compare') {
      return (
        <Button
          size="small"
          startIcon={<CloseIcon />}
          onClick={handleExitCompareMode}
          disabled={saving || loading}
        >
          Back to View
        </Button>
      );
    }
    
    // View mode - conflict state
    if (isConflict) {
      return (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button
            size="small"
            variant="contained"
            color="error"
            startIcon={<WarningIcon />}
            onClick={() => {
              // TODO: Open conflict resolution dialog
              logger.info('[DynamicSingleItemCard] Resolve conflict clicked');
            }}
            disabled={saving || loading}
          >
            Resolve Conflict
          </Button>
        </Stack>
      );
    }
    
    // View mode - draft state
    if (isDraft) {
      return (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button
            size="small"
            variant="contained"
            color="success"
            startIcon={saving ? <CircularProgress size={16} /> : <CheckIcon />}
            onClick={handleAccept}
            disabled={saving || loading}
          >
            Accept
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="error"
            startIcon={<CloseIcon />}
            onClick={handleRejectClick}
            disabled={saving || loading}
          >
            Reject
          </Button>
          {versions.length > 1 && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<CompareIcon />}
              onClick={handleEnterCompareMode}
              disabled={saving || loading}
            >
              Compare
            </Button>
          )}
        </Stack>
      );
    }
    
    // View mode - active state (no action buttons needed for inline editing)
    return (
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        {!isEmpty && versions.length > 1 && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<CompareIcon />}
            onClick={handleEnterCompareMode}
            disabled={saving || loading}
          >
            Compare
          </Button>
        )}
      </Stack>
    );
  };
  
  // Render empty state
  if (isEmpty && mode === 'view') {
    return (
      <Paper
        className={className}
        sx={{
          p: 4,
          textAlign: 'center',
          border: '2px dashed',
          borderColor: 'divider',
          bgcolor: alpha(theme.palette.primary.main, 0.02),
        }}
      >
        <Typography variant="h6" gutterBottom color="text.secondary">
          {schema.singleItemTitle || schema.title}
        </Typography>
        <Typography variant="body2" color="text.secondary" paragraph>
          You haven&apos;t added your {schema.title.toLowerCase()} yet.
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Click on any field below to start adding information.
        </Typography>
      </Paper>
    );
  }
  
  return (
    <Card
      className={className}
      role="article"
      aria-label={getStateAriaLabel(visualState)}
      sx={{
        ...cardStyle,
        '&:hover': getCardHoverStyle(theme),
        '&:focus-visible': {
          outline: `2px solid ${theme.palette.primary.main}`,
          outlineOffset: '2px',
        },
      }}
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
            <Typography variant="h6" component="h3" gutterBottom>
              {schema.singleItemTitle || schema.title}
            </Typography>
            {schema.description && (
              <Typography variant="body2" color="text.secondary">
                {schema.description}
              </Typography>
            )}
          </Box>
          
          <Stack direction="row" spacing={0.5} flexShrink={0}>
            {renderStateBadge()}
          </Stack>
        </Stack>
        
        {/* Error Alert */}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        
        {/* Validation Errors */}
        {validationErrors.length > 0 && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            <Typography variant="body2" fontWeight={600} gutterBottom>
              Please fix the following errors:
            </Typography>
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {validationErrors.map((err, index) => (
                <li key={index}>
                  <Typography variant="caption">{err.message}</Typography>
                </li>
              ))}
            </ul>
          </Alert>
        )}
        
        {/* Show All Fields Toggle */}
        {mode === 'view' && item && schema.fields.some(f => f.showInCard === false) && (
          <Box sx={{ mb: 2 }}>
            <Button
              size="small"
              variant="text"
              onClick={() => setShowAllFields(!showAllFields)}
              sx={{ textTransform: 'none', fontSize: '0.75rem' }}
            >
              {showAllFields ? 'Hide' : 'Show'} additional fields
            </Button>
          </Box>
        )}
        
        {/* Content Area */}
        <Box sx={{ transition: 'all 0.3s ease-in-out' }}>
          {mode === 'view' && item && (
            <Grid container spacing={2}>
              {schema.fields
                .filter(field => showAllFields || field.showInCard !== false)
                .map(field => (
                  <Grid key={field.key} size={{ xs: 12, sm: field.gridWidth || 12 }}>
                    <DynamicFieldInline
                      field={field}
                      value={(item.data as Record<string, unknown>)[field.key]}
                      onChange={(value) => handleFieldChange(field.key, value)}
                      errors={validationErrors}
                      disabled={saving || loading || isDraft || isConflict}
                      compact
                    />
                  </Grid>
                ))}
            </Grid>
          )}
          
          {mode === 'compare' && versions.length > 1 && item && (
            <DynamicComparisonView
              versions={versions}
              fields={schema.fields}
              initialNewVersionId={item.version.id}
              onApplyChanges={async (mergedData) => {
                setSaving(true);
                setError(null);
                
                try {
                  // If this is a draft, update it with merged data then accept
                  if (isDraft) {
                    // Update the draft with merged data and mark as user-edited
                    // Note: updateItem deletes old draft and creates new one, returning new draft
                    const { updateItem, acceptDraft } = useVersionStore.getState();
                    const updatedDraft = await updateItem(item.version.id, mergedData, true);
                    
                    // Accept the NEW draft (not the old one that was deleted)
                    await acceptDraft(updatedDraft.version.id);
                  } else {
                    // If not a draft, just update the active version
                    if (onUpdate) {
                      await onUpdate(mergedData as T);
                    }
                  }
                  
                  showSnackbar('Changes applied successfully', 'success');
                  // Exit compare mode after applying
                  setMode('view');
                } catch (err) {
                  logger.error('[DynamicSingleItemCard] Error applying changes:', err);
                  const errorMessage = err instanceof Error ? err.message : 'Failed to apply changes';
                  setError(errorMessage);
                  showSnackbar(errorMessage, 'error');
                } finally {
                  setSaving(false);
                }
              }}
            />
          )}
        </Box>
        
        {/* Version Timeline */}
        {mode === 'view' && !isEmpty && versions.length > 0 && (
          <VersionTimeline
            versions={versions}
            currentVersionId={item!.version.id}
            onRestore={async (versionId) => {
              logger.info('[DynamicSingleItemCard] Restore version:', versionId);
              // TODO: Implement restore functionality
            }}
          />
        )}
      </CardContent>
      
      {/* Action Bar */}
      <CardActions sx={{ px: 2, pb: 2, pt: 0, justifyContent: 'flex-end' }}>
        {renderActionBar()}
      </CardActions>
      
      {/* Reject Confirmation Dialog */}
      <ConfirmationDialog
        open={showRejectDialog}
        onClose={handleRejectCancel}
        onConfirm={handleRejectConfirm}
        title="Reject Suggestion"
        description={`Are you sure you want to reject this ${item && isAgentCreated(item) ? 'AI-suggested' : ''} change? This action cannot be undone.`}
      />
    </Card>
  );
};

export default DynamicSingleItemCard;
