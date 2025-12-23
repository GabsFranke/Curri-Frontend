/**
 * Awards Section Schema
 * 
 * Defines the structure, validation, and display logic for award items.
 * 
 * @see frontend/types/profile-schema.types.ts
 */

import { SectionSchema, FieldDefinition } from '@/types/profile-schema.types';
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents';
import { format, parseISO } from 'date-fns';

/**
 * Award item type (matches backend ProfileAward model)
 */
export interface AwardItem {
  id?: string;
  title: string;
  awarder?: string;
  date?: string;
  description?: string;
  metadata?: Record<string, unknown>;
  highlights?: string[];
  display_order?: number;
}

/**
 * Field definitions for Awards section
 */
const awardsFields: FieldDefinition[] = [
  {
    key: 'title',
    label: 'Award Title',
    type: 'text',
    required: true,
    placeholder: 'e.g., Employee of the Year',
    helperText: 'Name of the award or recognition',
    gridWidth: 8,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'Award title is required',
      },
      {
        type: 'minLength',
        value: 2,
        message: 'Award title must be at least 2 characters',
      },
      {
        type: 'maxLength',
        value: 255,
        message: 'Award title must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-:]+$/,
        message: 'Award title contains invalid characters',
      },
    ],
  },
  {
    key: 'date',
    label: 'Date',
    type: 'date',
    required: false,
    helperText: 'When the award was received',
    gridWidth: 4,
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
    key: 'awarder',
    label: 'Awarded By',
    type: 'text',
    required: false,
    placeholder: 'e.g., Acme Corporation',
    helperText: 'Organization or person who gave the award',
    gridWidth: 12,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'maxLength',
        value: 255,
        message: 'Awarder must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-]+$/,
        message: 'Awarder contains invalid characters',
      },
    ],
  },
  {
    key: 'description',
    label: 'Description',
    type: 'textarea',
    required: false,
    placeholder: 'Describe the award and why you received it...',
    helperText: 'Details about the award and your achievement',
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
    label: 'Key Details',
    type: 'highlights',
    required: false,
    helperText: 'Add bullet points for key details about the award',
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
 * Awards Section Schema
 * 
 * Type: 'list' - Multiple award items per user
 */
export const awardsSchema: SectionSchema<AwardItem> = {
  id: 'awards',
  title: 'Awards & Honors',
  icon: EmojiEventsIcon,
  type: 'list',
  fields: awardsFields,
  
  // Card display functions
  cardTitle: (item: AwardItem) => {
    return item.title || 'Untitled Award';
  },
  
  cardSubtitle: (item: AwardItem) => {
    return item.awarder || 'No awarder specified';
  },
  
  cardSummary: (item: AwardItem) => {
    if (item.date) {
      try {
        return format(parseISO(item.date), 'MMMM yyyy');
      } catch {
        return item.date;
      }
    }
    return '';
  },
  
  // Section-level validation
  validate: (item: AwardItem) => {
    const errors = [];
    
    // Validate required fields
    if (!item.title || item.title.trim().length === 0) {
      errors.push({
        field: 'title',
        message: 'Award title is required',
        rule: 'required' as const,
      });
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
  
  description: 'Add your awards, honors, and recognitions.',
  enabled: true,
  order: 8,
};

export default awardsSchema;
