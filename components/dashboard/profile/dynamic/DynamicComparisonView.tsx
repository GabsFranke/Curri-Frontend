/**
 * DynamicComparisonView Component
 * 
 * Universal comparison component for the schema-driven profile versioning UI.
 * Shows field-by-field comparison between two versions of a profile item.
 * 
 * Features:
 * - Version selector dropdowns to choose which versions to compare
 * - Field-by-field comparison with old version above, new version below
 * - Arrow indicator between versions
 * - Highlight changed fields with warning color
 * - Show unchanged fields in neutral color
 * - Summary of changed fields count
 * - Mobile responsive (stacks vertically)
 * 
 */

"use client";

import React, { useMemo, useState } from 'react';
import {
  Box,
  Typography,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Stack,
  Paper,
  Chip,
  useTheme,
  useMediaQuery,
  alpha,
  SelectChangeEvent,
} from '@mui/material';
import {
  ArrowDownward as ArrowDownIcon,
  Person as PersonIcon,
  SmartToy as SmartToyIcon,
  FileDownload as ImportIcon,
  Warning as WarningIcon,
  CheckCircle as CheckCircleIcon,
} from '@mui/icons-material';
import { format } from 'date-fns';
import { isEqual } from 'lodash';

import { FieldDefinition } from '@/types/profile-schema.types';
import { ItemVersion } from '@/types/profile-schema.types';
import { DynamicFieldView } from './DynamicFieldView';

export interface DynamicComparisonViewProps {
  /** All available versions for comparison */
  versions: ItemVersion[];
  
  /** Field definitions from schema */
  fields: FieldDefinition[];
  
  /** Initially selected old version ID (defaults to second newest) */
  initialOldVersionId?: string;
  
  /** Initially selected new version ID (defaults to newest) */
  initialNewVersionId?: string;
  
  /** Callback when version selection changes */
  onVersionChange?: (oldVersionId: string, newVersionId: string) => void;
  
  /** Additional CSS class name */
  className?: string;
}

const creatorConfig = {
  USER: {
    icon: PersonIcon,
    label: 'You',
    color: 'primary' as const,
  },
  AGENT: {
    icon: SmartToyIcon,
    label: 'AI',
    color: 'info' as const,
  },
  IMPORT: {
    icon: ImportIcon,
    label: 'Import',
    color: 'secondary' as const,
  },
};

/**
 * DynamicComparisonView Component
 * 
 * Renders a field-by-field comparison between two versions.
 */
export const DynamicComparisonView: React.FC<DynamicComparisonViewProps> = ({
  versions,
  fields,
  initialOldVersionId,
  initialNewVersionId,
  onVersionChange,
  className,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  
  // Sort versions by version number descending (newest first)
  const sortedVersions = useMemo(() => {
    return [...versions].sort((a, b) => b.version - a.version);
  }, [versions]);
  
  // Initialize selected versions
  const [oldVersionId, setOldVersionId] = useState<string>(() => {
    if (initialOldVersionId) return initialOldVersionId;
    // Default to second newest version
    return sortedVersions.length > 1 ? sortedVersions[1].id : sortedVersions[0]?.id || '';
  });
  
  const [newVersionId, setNewVersionId] = useState<string>(() => {
    if (initialNewVersionId) return initialNewVersionId;
    // Default to newest version
    return sortedVersions[0]?.id || '';
  });
  
  // Get selected versions
  const oldVersion = useMemo(() => {
    return versions.find(v => v.id === oldVersionId);
  }, [versions, oldVersionId]);
  
  const newVersion = useMemo(() => {
    return versions.find(v => v.id === newVersionId);
  }, [versions, newVersionId]);
  
  // Calculate field changes
  const fieldChanges = useMemo(() => {
    if (!oldVersion || !newVersion) return [];
    
    return fields
      .filter(field => field.showInComparison !== false)
      .map(field => {
        const oldData = oldVersion.data as Record<string, unknown>;
        const newData = newVersion.data as Record<string, unknown>;
        const oldValue = oldData[field.key];
        const newValue = newData[field.key];
        const hasChanged = !isEqual(oldValue, newValue);
        
        return {
          field,
          oldValue,
          newValue,
          hasChanged,
        };
      });
  }, [oldVersion, newVersion, fields]);
  
  // Count changed fields
  const changedFieldsCount = useMemo(() => {
    return fieldChanges.filter(fc => fc.hasChanged).length;
  }, [fieldChanges]);
  
  // Handle version selection changes
  const handleOldVersionChange = (event: SelectChangeEvent<string>) => {
    const newOldVersionId = event.target.value;
    setOldVersionId(newOldVersionId);
    if (onVersionChange) {
      onVersionChange(newOldVersionId, newVersionId);
    }
  };
  
  const handleNewVersionChange = (event: SelectChangeEvent<string>) => {
    const newNewVersionId = event.target.value;
    setNewVersionId(newNewVersionId);
    if (onVersionChange) {
      onVersionChange(oldVersionId, newNewVersionId);
    }
  };
  
  // Format version label for dropdown
  const formatVersionLabel = (version: ItemVersion) => {
    const config = creatorConfig[version.created_by];
    const timestamp = format(new Date(version.created_at), 'MMM d, yyyy');
    return `v${version.version} by ${config.label} • ${timestamp}`;
  };
  
  // Render creator badge
  const renderCreatorBadge = (version: ItemVersion) => {
    const config = creatorConfig[version.created_by];
    const Icon = config.icon;
    
    return (
      <Chip
        icon={<Icon sx={{ fontSize: '0.875rem' }} />}
        label={config.label}
        size="small"
        color={config.color}
        sx={{
          height: 22,
          fontSize: '0.75rem',
          fontWeight: 500,
        }}
      />
    );
  };
  
  if (versions.length < 2) {
    return (
      <Box className={className} sx={{ p: 3, textAlign: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          At least two versions are required for comparison.
        </Typography>
      </Box>
    );
  }
  
  if (!oldVersion || !newVersion) {
    return (
      <Box className={className} sx={{ p: 3, textAlign: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          Unable to load selected versions.
        </Typography>
      </Box>
    );
  }
  
  return (
    <Box className={className}>
      {/* Version Selectors */}
      <Paper
        elevation={0}
        sx={{
          p: 2,
          mb: 3,
          bgcolor: alpha(theme.palette.primary.main, 0.05),
          border: 1,
          borderColor: 'divider',
        }}
      >
        <Stack
          direction={isMobile ? 'column' : 'row'}
          spacing={2}
          alignItems={isMobile ? 'stretch' : 'center'}
          justifyContent="space-between"
        >
          {/* Old Version Selector */}
          <FormControl fullWidth={isMobile} sx={{ minWidth: isMobile ? 'auto' : 280 }}>
            <InputLabel id="old-version-label">Old Version</InputLabel>
            <Select
              labelId="old-version-label"
              id="old-version-select"
              value={oldVersionId}
              label="Old Version"
              onChange={handleOldVersionChange}
              size="small"
            >
              {sortedVersions.map(version => (
                <MenuItem key={version.id} value={version.id}>
                  {formatVersionLabel(version)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          
          {/* Arrow Indicator */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'text.secondary',
              ...(isMobile && {
                transform: 'rotate(0deg)',
                my: 1,
              }),
            }}
          >
            <ArrowDownIcon fontSize="large" />
          </Box>
          
          {/* New Version Selector */}
          <FormControl fullWidth={isMobile} sx={{ minWidth: isMobile ? 'auto' : 280 }}>
            <InputLabel id="new-version-label">New Version</InputLabel>
            <Select
              labelId="new-version-label"
              id="new-version-select"
              value={newVersionId}
              label="New Version"
              onChange={handleNewVersionChange}
              size="small"
            >
              {sortedVersions.map(version => (
                <MenuItem key={version.id} value={version.id}>
                  {formatVersionLabel(version)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </Paper>
      
      {/* Field Comparisons */}
      <Stack spacing={2}>
        {fieldChanges.map(({ field, oldValue, newValue, hasChanged }) => (
          <Paper
            key={field.key}
            elevation={0}
            sx={{
              border: 1,
              borderColor: hasChanged ? 'warning.main' : 'divider',
              borderRadius: 2,
              overflow: 'hidden',
              transition: 'all 0.2s ease-in-out',
              ...(hasChanged && {
                bgcolor: alpha(theme.palette.warning.main, 0.02),
              }),
            }}
          >
            {/* Field Header */}
            <Box
              sx={{
                px: 2,
                py: 1.5,
                bgcolor: hasChanged
                  ? alpha(theme.palette.warning.main, 0.08)
                  : alpha(theme.palette.action.hover, 0.5),
                borderBottom: 1,
                borderColor: 'divider',
              }}
            >
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                flexWrap="wrap"
                gap={1}
              >
                <Typography
                  variant="subtitle2"
                  fontWeight={600}
                  color={hasChanged ? 'warning.dark' : 'text.primary'}
                >
                  {field.label}
                </Typography>
                {hasChanged ? (
                  <Chip
                    icon={<WarningIcon sx={{ fontSize: '0.875rem' }} />}
                    label="Changed"
                    size="small"
                    color="warning"
                    sx={{
                      height: 22,
                      fontSize: '0.75rem',
                      fontWeight: 600,
                    }}
                  />
                ) : (
                  <Chip
                    icon={<CheckCircleIcon sx={{ fontSize: '0.875rem' }} />}
                    label="Unchanged"
                    size="small"
                    sx={{
                      height: 22,
                      fontSize: '0.75rem',
                      bgcolor: alpha(theme.palette.success.main, 0.1),
                      color: 'success.dark',
                    }}
                  />
                )}
              </Stack>
            </Box>
            
            {/* Old Version */}
            <Box sx={{ p: 2, bgcolor: 'background.paper' }}>
              <Stack direction="row" alignItems="center" spacing={1} mb={1}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  fontWeight={600}
                  sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}
                >
                  Old (v{oldVersion.version})
                </Typography>
                {renderCreatorBadge(oldVersion)}
              </Stack>
              <DynamicFieldView
                field={field}
                value={oldValue}
                hideLabel
                showEmpty
                compact
              />
            </Box>
            
            {/* Arrow Indicator */}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                py: 1,
                bgcolor: hasChanged
                  ? alpha(theme.palette.warning.main, 0.05)
                  : alpha(theme.palette.action.hover, 0.3),
              }}
            >
              <ArrowDownIcon
                sx={{
                  color: hasChanged ? 'warning.main' : 'text.secondary',
                  fontSize: '1.5rem',
                }}
              />
            </Box>
            
            {/* New Version */}
            <Box sx={{ p: 2, bgcolor: 'background.paper' }}>
              <Stack direction="row" alignItems="center" spacing={1} mb={1}>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  fontWeight={600}
                  sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}
                >
                  New (v{newVersion.version})
                </Typography>
                {renderCreatorBadge(newVersion)}
              </Stack>
              <DynamicFieldView
                field={field}
                value={newValue}
                hideLabel
                showEmpty
                compact
              />
            </Box>
          </Paper>
        ))}
      </Stack>
      
      {/* Summary */}
      <Paper
        elevation={0}
        sx={{
          mt: 3,
          p: 2,
          bgcolor: changedFieldsCount > 0
            ? alpha(theme.palette.warning.main, 0.05)
            : alpha(theme.palette.success.main, 0.05),
          border: 1,
          borderColor: changedFieldsCount > 0 ? 'warning.main' : 'success.main',
        }}
      >
        <Stack direction="row" alignItems="center" spacing={1}>
          {changedFieldsCount > 0 ? (
            <WarningIcon color="warning" fontSize="small" />
          ) : (
            <CheckCircleIcon color="success" fontSize="small" />
          )}
          <Typography variant="body2" fontWeight={500}>
            {changedFieldsCount === 0 ? (
              'No fields changed between these versions'
            ) : changedFieldsCount === 1 ? (
              '1 field changed'
            ) : (
              `${changedFieldsCount} fields changed`
            )}
          </Typography>
        </Stack>
      </Paper>
    </Box>
  );
};

export default DynamicComparisonView;
