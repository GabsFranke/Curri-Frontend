/**
 * Experience Section Schema
 * 
 * Pilot schema for the schema-driven profile versioning UI.
 * Defines the structure, validation, and display logic for work experience items.
 * 
 * @see frontend/types/profile-schema.types.ts
 */

import { SectionSchema, FieldDefinition } from '@/types/profile-schema.types';
import { ExperienceItem } from '@/types/cv-content.types';
import WorkIcon from '@mui/icons-material/Work';
import { format, parseISO } from 'date-fns';

/**
 * Field definitions for Experience section
 */
const experienceFields: FieldDefinition[] = [
  {
    key: 'job_title',
    label: 'Job Title',
    type: 'text',
    required: true,
    placeholder: 'e.g., Senior Software Engineer',
    helperText: 'Your role or position title',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'Job title is required',
      },
      {
        type: 'minLength',
        value: 2,
        message: 'Job title must be at least 2 characters',
      },
      {
        type: 'maxLength',
        value: 100,
        message: 'Job title must not exceed 100 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-/+]+$/,
        message: 'Job title contains invalid characters',
      },
    ],
  },
  {
    key: 'company_name',
    label: 'Company',
    type: 'text',
    required: true,
    placeholder: 'e.g., Acme Corporation',
    helperText: 'Company or organization name',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'Company name is required',
      },
      {
        type: 'minLength',
        value: 2,
        message: 'Company name must be at least 2 characters',
      },
      {
        type: 'maxLength',
        value: 100,
        message: 'Company name must not exceed 100 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-]+$/,
        message: 'Company name contains invalid characters',
      },
    ],
  },
  {
    key: 'start_date',
    label: 'Start Date',
    type: 'date',
    required: true,
    helperText: 'When you started this position',
    gridWidth: 3,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'Start date is required',
      },
      {
        type: 'date',
        message: 'Please enter a valid date',
      },
    ],
    format: (value: unknown) => {
      if (!value || typeof value !== 'string') return '';
      try {
        return format(parseISO(value), 'MMM yyyy');
      } catch {
        return value;
      }
    },
  },
  {
    key: 'end_date',
    label: 'End Date',
    type: 'date',
    required: false,
    helperText: 'Leave blank if currently employed',
    gridWidth: 3,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'date',
        message: 'Please enter a valid date',
      },
      {
        type: 'custom',
        message: 'End date must be after start date',
        validator: (value: unknown) => {
          // Note: Cross-field validation is handled in section-level validate()
          // This validator only checks if the value itself is valid
          if (!value) return true;
          try {
            parseISO(String(value));
            return true;
          } catch {
            return false;
          }
        },
      },
    ],
    format: (value: unknown) => {
      if (!value || typeof value !== 'string') return 'Present';
      try {
        return format(parseISO(value), 'MMM yyyy');
      } catch {
        return value;
      }
    },
  },
  {
    key: 'location',
    label: 'Location',
    type: 'text',
    required: false,
    placeholder: 'e.g., San Francisco, CA or Remote',
    helperText: 'City, state/country, or "Remote"',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'maxLength',
        value: 100,
        message: 'Location must not exceed 100 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s,.-]+$/,
        message: 'Location contains invalid characters',
      },
    ],
  },
  {
    key: 'description',
    label: 'Description',
    type: 'textarea',
    required: false,
    placeholder: 'Describe your role, responsibilities, and key contributions...',
    helperText: 'Brief overview of your role and responsibilities',
    gridWidth: 12,
    showInCard: false,
    showInComparison: true,
    rows: 4,
    minRows: 3,
    maxRows: 10,
    validation: [
      {
        type: 'maxLength',
        value: 2000,
        message: 'Description must not exceed 2000 characters',
      },
    ],
  },
  {
    key: 'highlights',
    label: 'Key Achievements',
    type: 'highlights',
    required: false,
    helperText: 'Add bullet points for your key achievements and accomplishments',
    gridWidth: 12,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'custom',
        message: 'Each highlight must be between 10 and 500 characters',
        validator: (value: unknown) => {
          if (!value || !Array.isArray(value)) return true;
          return value.every(
            (highlight) =>
              typeof highlight === 'string' &&
              highlight.length >= 10 &&
              highlight.length <= 500
          );
        },
      },
    ],
  },
  {
    key: 'metadata',
    label: 'Facts',
    type: 'metadata',
    required: false,
    helperText: 'Relevant facts as structured data',
    gridWidth: 12,
    showInCard: false,
    showInComparison: true,
    disabled: true, // This field is managed by the system
  },
  {
    key: 'display_order',
    label: 'Display Order',
    type: 'number',
    required: false,
    helperText: 'Order in which this item appears (managed automatically)',
    gridWidth: 6,
    showInCard: false,
    showInComparison: false,
    disabled: true, // This field is managed by the system
    defaultValue: 0,
  },
];

/**
 * Experience Section Schema
 * 
 * Type: 'list' - Multiple experience items per user
 * 
 * Features:
 * - Add/edit/delete individual experience items
 * - Version tracking per item
 * - Card-based display with title, subtitle, and summary
 * - Inline editing and comparison
 */
export const experienceSchema: SectionSchema<ExperienceItem> = {
  id: 'experience',
  title: 'Work Experience',
  icon: WorkIcon,
  type: 'list',
  fields: experienceFields,
  
  // Card display functions for list view
  cardTitle: (item: ExperienceItem) => {
    return item.job_title || 'Untitled Position';
  },
  
  cardSubtitle: (item: ExperienceItem) => {
    return item.company_name || 'Unknown Company';
  },
  
  cardSummary: (item: ExperienceItem) => {
    const parts: string[] = [];
    
    // Date range
    if (item.start_date) {
      try {
        const start = format(parseISO(item.start_date), 'MMM yyyy');
        const end = item.end_date
          ? format(parseISO(item.end_date), 'MMM yyyy')
          : 'Present';
        parts.push(`${start} - ${end}`);
      } catch {
        // If date parsing fails, use raw values
        parts.push(`${item.start_date} - ${item.end_date || 'Present'}`);
      }
    }
    
    // Location
    if (item.location) {
      parts.push(item.location);
    }
    
    return parts.join(' • ');
  },
  
  // Section-level validation
  validate: (item: ExperienceItem) => {
    const errors = [];
    
    // Validate required fields
    if (!item.job_title || item.job_title.trim().length === 0) {
      errors.push({
        field: 'job_title',
        message: 'Job title is required',
        rule: 'required' as const,
      });
    }
    
    if (!item.company_name || item.company_name.trim().length === 0) {
      errors.push({
        field: 'company_name',
        message: 'Company name is required',
        rule: 'required' as const,
      });
    }
    
    if (!item.start_date) {
      errors.push({
        field: 'start_date',
        message: 'Start date is required',
        rule: 'required' as const,
      });
    }
    
    // Validate date logic
    if (item.start_date && item.end_date) {
      try {
        const start = parseISO(item.start_date);
        const end = parseISO(item.end_date);
        if (end < start) {
          errors.push({
            field: 'end_date',
            message: 'End date must be after start date',
            rule: 'custom' as const,
          });
        }
      } catch {
        // Invalid date format
        errors.push({
          field: 'start_date',
          message: 'Invalid date format',
          rule: 'date' as const,
        });
      }
    }
    
    // Validate highlights
    if (item.highlights && Array.isArray(item.highlights)) {
      item.highlights.forEach((highlight, index) => {
        if (typeof highlight !== 'string') {
          errors.push({
            field: `highlights[${index}]`,
            message: 'Highlight must be a string',
            rule: 'custom' as const,
          });
        } else if (highlight.length < 10) {
          errors.push({
            field: `highlights[${index}]`,
            message: 'Highlight must be at least 10 characters',
            rule: 'minLength' as const,
          });
        } else if (highlight.length > 500) {
          errors.push({
            field: `highlights[${index}]`,
            message: 'Highlight must not exceed 500 characters',
            rule: 'maxLength' as const,
          });
        }
      });
    }
    
    return errors;
  },
  
  description: 'Add your work experience to showcase your professional background and achievements.',
  enabled: true,
  order: 1,
};

export default experienceSchema;
