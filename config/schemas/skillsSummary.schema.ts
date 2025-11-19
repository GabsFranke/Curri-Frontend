/**
 * Skills Summary Section Schema
 * 
 * Single-item section for a narrative summary of skills and expertise.
 * 
 * @see frontend/types/profile-schema.types.ts
 */

import { SectionSchema, FieldDefinition } from '@/types/profile-schema.types';
import StarIcon from '@mui/icons-material/Star';

/**
 * Skills Summary item type (matches backend ProfileSkillsSummary model)
 */
export interface SkillsSummaryItem {
  description?: string;
  metadata?: Record<string, unknown>;
  highlights?: string[];
}

/**
 * Field definitions for Skills Summary section
 */
const skillsSummaryFields: FieldDefinition[] = [
  {
    key: 'description',
    label: 'Skills Summary',
    type: 'textarea',
    required: false,
    placeholder: 'Write a narrative summary of your skills and expertise...',
    helperText: 'A comprehensive overview of your technical and professional skills',
    gridWidth: 12,
    showInCard: false,
    showInComparison: true,
    rows: 6,
    minRows: 4,
    maxRows: 15,
    validation: [
      {
        type: 'maxLength',
        value: 5000,
        message: 'Description must not exceed 5000 characters',
      },
    ],
  },
  {
    key: 'highlights',
    label: 'Key Skills',
    type: 'highlights',
    required: false,
    helperText: 'Add bullet points highlighting your most important skills',
    gridWidth: 12,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'custom',
        message: 'Each highlight must be between 5 and 500 characters',
        validator: (value: unknown) => {
          if (!value || !Array.isArray(value)) return true;
          return value.every(
            (highlight) =>
              typeof highlight === 'string' &&
              highlight.length >= 5 &&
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
    showInComparison: false,
    disabled: true,
  },
];

/**
 * Skills Summary Section Schema
 * 
 * Type: 'single' - One item per user
 * 
 * Features:
 * - Single item per user (no add/delete)
 * - Version tracking for the single item
 * - Full-width card display
 * - Inline editing and comparison
 */
export const skillsSummarySchema: SectionSchema<SkillsSummaryItem> = {
  id: 'skillsSummary',
  title: 'Skills Summary',
  icon: StarIcon,
  type: 'single',
  fields: skillsSummaryFields,
  
  // Single item title
  singleItemTitle: 'Your Skills Overview',
  
  // Section-level validation
  validate: (item: SkillsSummaryItem) => {
    const errors: Array<{
      field: string;
      message: string;
      rule: 'required' | 'minLength' | 'maxLength' | 'pattern' | 'email' | 'url' | 'phone' | 'date' | 'custom';
    }> = [];
    
    // Validate highlights
    if (item.highlights && Array.isArray(item.highlights)) {
      item.highlights.forEach((highlight, index) => {
        if (typeof highlight !== 'string') {
          errors.push({
            field: `highlights[${index}]`,
            message: 'Highlight must be a string',
            rule: 'custom' as const,
          });
        } else if (highlight.length < 5) {
          errors.push({
            field: `highlights[${index}]`,
            message: 'Highlight must be at least 5 characters',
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
  
  description: 'A narrative summary of your skills and expertise.',
  enabled: true,
  order: 4,
};

export default skillsSummarySchema;
