/**
 * DynamicFieldInline Component
 * 
 * Universal inline-editable field component for the schema-driven profile versioning UI.
 * Combines DynamicFieldView (read-only) with inline editing capability similar to EditableField.
 * 
 * Features:
 * - Click to edit any field inline
 * - No mode switching - edit one field at a time
 * - Validation before save
 * - Keyboard shortcuts (Enter to save, Escape to cancel)
 * - Mobile responsive
 * - Accessibility support
 * 
 * @see frontend/types/profile-schema.types.ts
 */

"use client";

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Box,
  Typography,
  TextField,
  IconButton,
  Tooltip,
  Chip,
  Link as MuiLink,
  useTheme,
  useMediaQuery,
  Stack,
  MenuItem,
  Checkbox,
  FormControlLabel,
  Select,
  OutlinedInput,
  FormControl,
  InputLabel,
  FormHelperText,
} from '@mui/material';
import {
  Edit as EditIcon,
  Check as CheckIcon,
  Close as CloseIcon,
  CheckCircle as CheckCircleIcon,
  Cancel as CancelIcon,
  Link as LinkIcon,
  CalendarToday as CalendarIcon,
  Email as EmailIcon,
  Phone as PhoneIcon,
  Language as UrlIcon,
  OpenInNew as OpenInNewIcon,
} from '@mui/icons-material';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import dayjs, { Dayjs } from 'dayjs';
import { format, parseISO, isValid } from 'date-fns';

import { FieldDefinition, ValidationError } from '@/types/profile-schema.types';
import { ProfileLink } from '@/store/profileSlices/types';

export interface DynamicFieldInlineProps {
  /** Field definition from schema */
  field: FieldDefinition;
  
  /** Current field value */
  value: unknown;
  
  /** Callback when value changes */
  onChange: (value: unknown) => Promise<void>;
  
  /** Validation errors */
  errors?: ValidationError[];
  
  /** Whether the field is disabled */
  disabled?: boolean;
  
  /** Whether to show in compact mode (smaller spacing) */
  compact?: boolean;
  
  /** Additional CSS class name */
  className?: string;
  
  /** Whether to hide the label */
  hideLabel?: boolean;
  
  /** Whether to show empty state */
  showEmpty?: boolean;
}

/**
 * DynamicFieldInline Component
 * 
 * Renders an inline-editable field that switches between view and edit mode on click.
 */
export const DynamicFieldInline: React.FC<DynamicFieldInlineProps> = ({
  field,
  value,
  onChange,
  errors = [],
  disabled = false,
  compact = false,
  className,
  hideLabel = false,
  showEmpty = true,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  const [isSaving, setIsSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  
  // Get field-specific errors
  const fieldErrors = useMemo(() => {
    return errors.filter(err => err.field === field.key);
  }, [errors, field.key]);
  
  const hasError = fieldErrors.length > 0;
  
  // Check if value is empty
  const isEmpty = useMemo(() => {
    if (value === null || value === undefined) return true;
    if (typeof value === 'string' && value.trim() === '') return true;
    if (Array.isArray(value) && value.length === 0) return true;
    if (typeof value === 'object' && Object.keys(value).length === 0) return true;
    return false;
  }, [value]);
  
  // Update editValue when value prop changes
  useEffect(() => {
    if (!isEditing) {
      setEditValue(value);
    }
  }, [value, isEditing]);
  
  // Focus input when entering edit mode
  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      // Select all text for easy replacement (text fields only)
      if (field.type === 'text' || field.type === 'email' || field.type === 'phone' || field.type === 'url') {
        inputRef.current.select();
      }
    }
  }, [isEditing, field.type]);
  
  // Validate the current edit value
  const validateValue = (val: unknown): string | null => {
    // Required validation
    if (field.required) {
      if (val === null || val === undefined || val === '') {
        return `${field.label} is required`;
      }
    }
    
    // Custom validation rules
    if (field.validation) {
      for (const rule of field.validation) {
        if (rule.validator && !rule.validator(val)) {
          return rule.message;
        }
      }
    }
    
    return null;
  };
  
  // Handle save
  const handleSave = async () => {
    // Check if value changed
    if (editValue === value) {
      setIsEditing(false);
      return;
    }
    
    // Validate
    const error = validateValue(editValue);
    if (error) {
      // Show error but don't save
      return;
    }
    
    setIsSaving(true);
    try {
      await onChange(editValue);
      setIsEditing(false);
    } catch (error) {
      console.error(`Failed to save ${field.key}:`, error);
      // Revert on error
      setEditValue(value);
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };
  
  // Handle cancel
  const handleCancel = () => {
    setEditValue(value);
    setIsEditing(false);
  };
  
  // Handle keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      handleCancel();
    } else if (e.key === 'Enter' && field.type !== 'textarea' && !e.shiftKey) {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Enter' && field.type === 'textarea' && e.ctrlKey) {
      e.preventDefault();
      handleSave();
    }
  };
  
  // Format the value for display
  const formattedValue = useMemo((): React.ReactNode => {
    if (isEmpty) return null;
    
    // Use custom format function if provided
    if (field.format) {
      try {
        return field.format(value);
      } catch (error) {
        console.error(`Error formatting field ${field.key}:`, error);
        return String(value);
      }
    }
    
    // Default formatting based on field type
    switch (field.type) {
      case 'date':
        return formatDate(value);
      
      case 'dateRange':
        return formatDateRange(value);
      
      case 'boolean':
        return value ? 'Yes' : 'No';
      
      case 'multiSelect':
        return Array.isArray(value) ? value.join(', ') : String(value);
      
      case 'select':
        const option = field.options?.find(opt => opt.value === value);
        return option?.label || String(value);
      
      case 'number':
        return typeof value === 'number' ? value.toLocaleString() : String(value);
      
      default:
        return String(value);
    }
  }, [value, field, isEmpty]);
  
  // Render edit mode
  if (isEditing) {
    return (
      <Box className={className} sx={{ py: compact ? 0.5 : 1 }}>
        {!hideLabel && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', mb: 0.5, fontWeight: 500 }}
          >
            {field.label}
            {field.required && <span style={{ color: theme.palette.error.main }}> *</span>}
          </Typography>
        )}
        
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.75 }}>
          {renderEditField()}
          
          <Box sx={{ display: 'flex', gap: 0.5, flexShrink: 0 }}>
            <Tooltip title="Save">
              <IconButton
                size="small"
                onClick={handleSave}
                disabled={isSaving || disabled}
                color="primary"
                sx={{
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  '&:hover': { bgcolor: 'primary.dark' },
                  width: 28,
                  height: 28,
                }}
              >
                <CheckIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Cancel">
              <IconButton
                size="small"
                onClick={handleCancel}
                disabled={isSaving}
                sx={{ width: 28, height: 28 }}
              >
                <CloseIcon sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
        
        {hasError && (
          <Typography variant="caption" color="error" sx={{ mt: 0.5, display: 'block' }}>
            {fieldErrors[0].message}
          </Typography>
        )}
        {field.helperText && !hasError && (
          <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
            {field.helperText}
          </Typography>
        )}
      </Box>
    );
  }
  
  // Render view mode
  return (
    <Box
      className={className}
      sx={{
        py: compact ? 0.5 : 1,
        px: 0.5,
        borderRadius: 0.5,
        transition: 'all 0.15s ease-in-out',
        cursor: disabled ? 'default' : 'pointer',
        position: 'relative',
        ...(!disabled && {
          '&:hover': {
            bgcolor: 'action.hover',
            '& .edit-icon': {
              opacity: 1,
            },
          },
        }),
      }}
      onClick={() => !disabled && setIsEditing(true)}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          mb: 0.5,
        }}
      >
        {!hideLabel && (
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              fontWeight: 600,
              fontSize: '0.65rem',
              textTransform: 'uppercase',
              letterSpacing: 0.5,
            }}
          >
            {field.label}
            {field.required && <span style={{ color: theme.palette.error.main }}> *</span>}
          </Typography>
        )}
        {!disabled && (
          <EditIcon
            className="edit-icon"
            sx={{
              fontSize: 14,
              color: 'action.active',
              opacity: 0,
              transition: 'opacity 0.15s ease-in-out',
            }}
          />
        )}
      </Box>
      
      {isEmpty && showEmpty ? (
        <Typography
          variant="body2"
          color="text.disabled"
          sx={{ fontStyle: 'italic', fontSize: '0.875rem' }}
        >
          {field.placeholder || 'Not provided'}
        </Typography>
      ) : isEmpty ? null : (
        renderViewField()
      )}
    </Box>
  );
  
  /**
   * Render the edit field based on type
   */
  function renderEditField() {
    const commonProps = {
      fullWidth: true,
      size: 'small' as const,
      disabled: isSaving || disabled,
      error: hasError,
      onKeyDown: handleKeyDown,
      sx: {
        '& .MuiInputBase-root': {
          bgcolor: 'background.paper',
          fontSize: '0.875rem',
        },
        '& .MuiInputBase-input': {
          py: 0.75,
        },
      },
    };
    
    switch (field.type) {
      case 'textarea':
      case 'richText':
        return (
          <TextField
            {...commonProps}
            inputRef={inputRef}
            multiline
            rows={field.rows || 3}
            value={editValue || ''}
            onChange={(e) => setEditValue(e.target.value)}
            placeholder={field.placeholder}
          />
        );
      
      case 'number':
        return (
          <TextField
            {...commonProps}
            inputRef={inputRef}
            type="number"
            value={editValue || ''}
            onChange={(e) => setEditValue(e.target.value ? Number(e.target.value) : null)}
            placeholder={field.placeholder}
          />
        );
      
      case 'boolean':
        return (
          <FormControlLabel
            control={
              <Checkbox
                checked={Boolean(editValue)}
                onChange={(e) => setEditValue(e.target.checked)}
                disabled={isSaving || disabled}
              />
            }
            label={field.label}
            sx={{ m: 0 }}
          />
        );
      
      case 'select':
        return (
          <FormControl {...commonProps}>
            <Select
              value={editValue || ''}
              onChange={(e) => setEditValue(e.target.value)}
              displayEmpty
            >
              {field.placeholder && (
                <MenuItem value="">
                  <em>{field.placeholder}</em>
                </MenuItem>
              )}
              {field.options?.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        );
      
      case 'multiSelect':
        return (
          <FormControl {...commonProps}>
            <Select
              multiple
              value={Array.isArray(editValue) ? editValue : []}
              onChange={(e) => setEditValue(e.target.value)}
              input={<OutlinedInput />}
              renderValue={(selected) => (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                  {(selected as string[]).map((val) => {
                    const option = field.options?.find(opt => opt.value === val);
                    return (
                      <Chip key={val} label={option?.label || val} size="small" />
                    );
                  })}
                </Box>
              )}
            >
              {field.options?.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        );
      
      case 'date':
        return (
          <LocalizationProvider dateAdapter={AdapterDayjs}>
            <DatePicker
              value={editValue ? dayjs(editValue as string) : null}
              onChange={(date) => setEditValue(date ? (date as Dayjs).format('YYYY-MM-DD') : null)}
              disabled={isSaving || disabled}
              slotProps={{
                textField: {
                  ...commonProps,
                  inputRef,
                },
              }}
            />
          </LocalizationProvider>
        );
      
      case 'dateRange':
        // For date ranges, we'll need a more complex UI
        // For now, just show a text field
        return (
          <TextField
            {...commonProps}
            inputRef={inputRef}
            value={JSON.stringify(editValue)}
            onChange={(e) => {
              try {
                setEditValue(JSON.parse(e.target.value));
              } catch {
                // Invalid JSON, ignore
              }
            }}
            placeholder="Date range (JSON)"
            helperText="Advanced: Edit as JSON"
          />
        );
      
      case 'text':
      case 'email':
      case 'phone':
      case 'url':
      default:
        return (
          <TextField
            {...commonProps}
            inputRef={inputRef}
            type={field.type === 'email' ? 'email' : field.type === 'url' ? 'url' : 'text'}
            value={editValue || ''}
            onChange={(e) => setEditValue(e.target.value)}
            placeholder={field.placeholder}
          />
        );
    }
  }
  
  /**
   * Render the view field based on type
   */
  function renderViewField() {
    const isUrl = field.type === 'url' && value && isValidUrl(String(value));
    const isEmail = field.type === 'email' && value;
    const isPhone = field.type === 'phone' && value;
    
    switch (field.type) {
      case 'boolean':
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {value ? (
              <CheckCircleIcon color="success" fontSize="small" />
            ) : (
              <CancelIcon color="error" fontSize="small" />
            )}
            <Typography variant="body2" color="text.primary" sx={{ fontSize: '0.875rem' }}>
              {formattedValue}
            </Typography>
          </Box>
        );
      
      case 'email':
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <EmailIcon fontSize="small" color="action" />
            <MuiLink
              href={`mailto:${value}`}
              variant="body2"
              color="primary"
              onClick={(e) => e.stopPropagation()}
              sx={{ textDecoration: 'none', '&:hover': { textDecoration: 'underline' }, fontSize: '0.875rem' }}
            >
              {formattedValue}
            </MuiLink>
          </Box>
        );
      
      case 'phone':
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PhoneIcon fontSize="small" color="action" />
            <MuiLink
              href={`tel:${value}`}
              variant="body2"
              color="primary"
              onClick={(e) => e.stopPropagation()}
              sx={{ textDecoration: 'none', '&:hover': { textDecoration: 'underline' }, fontSize: '0.875rem' }}
            >
              {formattedValue}
            </MuiLink>
          </Box>
        );
      
      case 'url':
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <UrlIcon fontSize="small" color="action" />
            <MuiLink
              href={String(value)}
              target="_blank"
              rel="noopener noreferrer"
              variant="body2"
              color="primary"
              onClick={(e) => e.stopPropagation()}
              sx={{ textDecoration: 'none', '&:hover': { textDecoration: 'underline' }, fontSize: '0.875rem' }}
            >
              {formattedValue}
            </MuiLink>
            <Tooltip title="Open in new tab">
              <OpenInNewIcon sx={{ fontSize: 12, color: 'action.active' }} />
            </Tooltip>
          </Box>
        );
      
      case 'date':
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CalendarIcon fontSize="small" color="action" />
            <Typography variant="body2" color="text.primary" sx={{ fontSize: '0.875rem' }}>
              {formattedValue}
            </Typography>
          </Box>
        );
      
      case 'dateRange':
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CalendarIcon fontSize="small" color="action" />
            <Typography variant="body2" color="text.primary" sx={{ fontSize: '0.875rem' }}>
              {formattedValue}
            </Typography>
          </Box>
        );
      
      case 'multiSelect':
        return (
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            {Array.isArray(value) && value.map((val, index) => {
              const option = field.options?.find(opt => opt.value === val);
              return (
                <Chip
                  key={index}
                  label={option?.label || val}
                  size="small"
                  variant="outlined"
                  sx={{ mb: 0.5 }}
                />
              );
            })}
          </Stack>
        );
      
      case 'select':
        return (
          <Chip
            label={formattedValue}
            size="small"
            variant="outlined"
          />
        );
      
      case 'highlights':
        return (
          <Box
            component="ul"
            sx={{
              m: 0,
              pl: 2.5,
              '& li': {
                mb: 0.5,
                '&:last-child': { mb: 0 },
              },
            }}
          >
            {Array.isArray(value) && value.map((highlight, index) => (
              <li key={index}>
                <Typography variant="body2" color="text.primary" sx={{ fontSize: '0.875rem' }}>
                  {highlight}
                </Typography>
              </li>
            ))}
          </Box>
        );
      
      case 'links':
        return (
          <Stack spacing={0.5}>
            {Array.isArray(value) && value.map((link: ProfileLink, index) => (
              <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <LinkIcon fontSize="small" color="action" />
                <MuiLink
                  href={link.value}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="body2"
                  color="primary"
                  onClick={(e) => e.stopPropagation()}
                  sx={{ textDecoration: 'none', '&:hover': { textDecoration: 'underline' }, fontSize: '0.875rem' }}
                >
                  {link.key || link.value}
                </MuiLink>
              </Box>
            ))}
          </Stack>
        );
      
      case 'textarea':
      case 'richText':
        return (
          <Typography
            variant="body2"
            color="text.primary"
            sx={{
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              fontSize: '0.875rem',
              lineHeight: 1.5,
            }}
          >
            {formattedValue}
          </Typography>
        );
      
      case 'text':
      case 'number':
      default:
        return (
          <Typography variant="body2" color="text.primary" sx={{ fontSize: '0.875rem' }}>
            {formattedValue}
          </Typography>
        );
    }
  }
};

/**
 * Format a date value
 */
function formatDate(value: unknown): string {
  if (!value) return '';
  
  try {
    const date = typeof value === 'string' ? parseISO(value) : value as Date;
    if (isValid(date)) {
      return format(date, 'MMM d, yyyy');
    }
  } catch (error) {
    console.error('Error formatting date:', error);
  }
  
  return String(value);
}

/**
 * Format a date range value
 */
function formatDateRange(value: unknown): string {
  if (!value || typeof value !== 'object') return '';
  
  const dateRange = value as { start_date?: unknown; end_date?: unknown };
  const { start_date, end_date } = dateRange;
  
  if (!start_date) return '';
  
  try {
    const start = formatDate(start_date);
    const end = end_date ? formatDate(end_date) : 'Present';
    return `${start} - ${end}`;
  } catch (error) {
    console.error('Error formatting date range:', error);
    return `${start_date} - ${end_date || 'Present'}`;
  }
}

/**
 * Check if a string is a valid URL
 */
function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

export default DynamicFieldInline;
