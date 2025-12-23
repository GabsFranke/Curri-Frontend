/**
 * Volunteer Experience Section Schema
 * 
 * Defines the structure, validation, and display logic for volunteer experience items.
 * 
 * @see frontend/types/profile-schema.types.ts
 */

import { SectionSchema, FieldDefinition } from '@/types/profile-schema.types';
import VolunteerActivismIcon from '@mui/icons-material/VolunteerActivism';
import { format, parseISO } from 'date-fns';

/**
 * Volunteer Experience item type (matches backend ProfileVolunteerExperience model)
 */
export interface VolunteerExperienceItem {
  id?: string;
  organization: string;
  role: string;
  cause?: string;
  start_date?: string;
  end_date?: string;
  description?: string;
  metadata?: Record<string, unknown>;
  highlights?: string[];
  display_order?: number;
}

/**
 * Field definitions for Volunteer Experience section
 */
const volunteerExperienceFields: FieldDefinition[] = [
  {
    key: 'role',
    label: 'Role',
    type: 'text',
    required: true,
    placeholder: 'e.g., Volunteer Coordinator',
    helperText: 'Your volunteer role or position',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'Role is required',
      },
      {
        type: 'minLength',
        value: 2,
        message: 'Role must be at least 2 characters',
      },
      {
        type: 'maxLength',
        value: 255,
        message: 'Role must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-/]+$/,
        message: 'Role contains invalid characters',
        validator: (value: unknown) => {
          if (!value || typeof value !== 'string') return true;
          return /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-/]+$/.test(value);
        },
      },
    ],
  },
  {
    key: 'organization',
    label: 'Organization',
    type: 'text',
    required: true,
    placeholder: 'e.g., Red Cross',
    helperText: 'Name of the organization',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'Organization is required',
      },
      {
        type: 'minLength',
        value: 2,
        message: 'Organization must be at least 2 characters',
      },
      {
        type: 'maxLength',
        value: 255,
        message: 'Organization must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-]+$/,
        message: 'Organization contains invalid characters',
      },
    ],
  },
  {
    key: 'cause',
    label: 'Cause',
    type: 'text',
    required: false,
    placeholder: 'e.g., Education, Environment, Health',
    helperText: 'The cause or mission area',
    gridWidth: 12,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'maxLength',
        value: 255,
        message: 'Cause must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-]+$/,
        message: 'Cause contains invalid characters',
      },
    ],
  },
  {
    key: 'start_date',
    label: 'Start Date',
    type: 'date',
    required: false,
    helperText: 'When you started volunteering',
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
    helperText: 'Leave blank if currently volunteering',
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
    placeholder: 'Describe your volunteer work, responsibilities, and impact...',
    helperText: 'Overview of your volunteer activities',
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
    label: 'Key Contributions',
    type: 'highlights',
    required: false,
    helperText: 'Add bullet points for key contributions and achievements',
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
 * Volunteer Experience Section Schema
 * 
 * Type: 'list' - Multiple volunteer experience items per user
 */
export const volunteerExperienceSchema: SectionSchema<VolunteerExperienceItem> = {
  id: 'volunteerExperience',
  title: 'Volunteer Experience',
  icon: VolunteerActivismIcon,
  type: 'list',
  fields: volunteerExperienceFields,
  
  // Card display functions
  cardTitle: (item: VolunteerExperienceItem) => {
    return item.role || 'Untitled Role';
  },
  
  cardSubtitle: (item: VolunteerExperienceItem) => {
    return item.organization || 'Unknown Organization';
  },
  
  cardSummary: (item: VolunteerExperienceItem) => {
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
    
    // Cause
    if (item.cause) {
      parts.push(item.cause);
    }
    
    return parts.join(' • ');
  },
  
  // Section-level validation
  validate: (item: VolunteerExperienceItem) => {
    const errors = [];
    
    // Validate required fields
    if (!item.role || item.role.trim().length === 0) {
      errors.push({
        field: 'role',
        message: 'Role is required',
        rule: 'required' as const,
      });
    }
    
    if (!item.organization || item.organization.trim().length === 0) {
      errors.push({
        field: 'organization',
        message: 'Organization is required',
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
  
  description: 'Add your volunteer work and community service.',
  enabled: true,
  order: 9,
};

export default volunteerExperienceSchema;
