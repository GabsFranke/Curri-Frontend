/**
 * Education Section Schema
 * 
 * Defines the structure, validation, and display logic for education items.
 * 
 * @see frontend/types/profile-schema.types.ts
 */

import { SectionSchema, FieldDefinition } from '@/types/profile-schema.types';
import SchoolIcon from '@mui/icons-material/School';
import { format, parseISO } from 'date-fns';

/**
 * Education item type (matches backend ProfileEducation model)
 */
export interface EducationItem {
  id?: string;
  institution_name: string;
  degree_name?: string;
  field_of_study?: string;
  start_date?: string;
  end_date?: string;
  description?: string;
  metadata?: Record<string, unknown>;
  highlights?: string[];
  display_order?: number;
}

/**
 * Field definitions for Education section
 */
const educationFields: FieldDefinition[] = [
  {
    key: 'institution_name',
    label: 'Institution',
    type: 'text',
    required: true,
    placeholder: 'e.g., Stanford University',
    helperText: 'Name of the educational institution',
    gridWidth: 12,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'Institution name is required',
      },
      {
        type: 'minLength',
        value: 2,
        message: 'Institution name must be at least 2 characters',
      },
      {
        type: 'maxLength',
        value: 255,
        message: 'Institution name must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-]+$/,
        message: 'Institution name contains invalid characters',
      },
    ],
  },
  {
    key: 'degree_name',
    label: 'Degree',
    type: 'text',
    required: false,
    placeholder: 'e.g., Bachelor of Science',
    helperText: 'Degree or certification obtained',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'maxLength',
        value: 255,
        message: 'Degree name must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-]+$/,
        message: 'Degree name contains invalid characters',
      },
    ],
  },
  {
    key: 'field_of_study',
    label: 'Field of Study',
    type: 'text',
    required: false,
    placeholder: 'e.g., Computer Science',
    helperText: 'Major or area of study',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'maxLength',
        value: 255,
        message: 'Field of study must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-]+$/,
        message: 'Field of study contains invalid characters',
      },
    ],
  },
  {
    key: 'start_date',
    label: 'Start Date',
    type: 'date',
    required: false,
    helperText: 'When you started this program',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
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
    helperText: 'Leave blank if currently enrolled',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'date',
        message: 'Please enter a valid date',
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
    key: 'description',
    label: 'Description',
    type: 'textarea',
    required: false,
    placeholder: 'Describe your studies, thesis, activities, or achievements...',
    helperText: 'Additional details about your education',
    gridWidth: 12,
    showInCard: true,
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
    label: 'Achievements',
    type: 'highlights',
    required: false,
    helperText: 'Add bullet points for academic achievements, honors, or activities',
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
    disabled: true,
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
    disabled: true,
    defaultValue: 0,
  },
];

/**
 * Education Section Schema
 * 
 * Type: 'list' - Multiple education items per user
 */
export const educationSchema: SectionSchema<EducationItem> = {
  id: 'education',
  title: 'Education',
  icon: SchoolIcon,
  type: 'list',
  fields: educationFields,
  
  // Card display functions
  cardTitle: (item: EducationItem) => {
    return item.institution_name || 'Untitled Institution';
  },
  
  cardSubtitle: (item: EducationItem) => {
    const parts: string[] = [];
    if (item.degree_name) parts.push(item.degree_name);
    if (item.field_of_study) parts.push(item.field_of_study);
    return parts.join(' in ') || 'No degree specified';
  },
  
  cardSummary: (item: EducationItem) => {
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
        parts.push(`${item.start_date} - ${item.end_date || 'Present'}`);
      }
    }
    
    return parts.join(' • ');
  },
  
  // Section-level validation
  validate: (item: EducationItem) => {
    const errors = [];
    
    // Validate required fields
    if (!item.institution_name || item.institution_name.trim().length === 0) {
      errors.push({
        field: 'institution_name',
        message: 'Institution name is required',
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
  
  description: 'Add your educational background and academic achievements.',
  enabled: true,
  order: 2,
};

export default educationSchema;
