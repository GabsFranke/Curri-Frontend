/**
 * Publications Section Schema
 * 
 * Defines the structure, validation, and display logic for publication items.
 * 
 * @see frontend/types/profile-schema.types.ts
 */

import { SectionSchema, FieldDefinition } from '@/types/profile-schema.types';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import { format, parseISO } from 'date-fns';

/**
 * Publication item type (matches backend ProfilePublication model)
 */
export interface PublicationItem {
  id?: string;
  title: string;
  publisher?: string;
  publication_date?: string;
  url?: string;
  description?: string;
  metadata?: Record<string, unknown>;
  highlights?: string[];
  display_order?: number;
}

/**
 * Field definitions for Publications section
 */
const publicationsFields: FieldDefinition[] = [
  {
    key: 'title',
    label: 'Title',
    type: 'text',
    required: true,
    placeholder: 'e.g., Machine Learning in Healthcare: A Survey',
    helperText: 'Title of the publication',
    gridWidth: 12,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'Title is required',
      },
      {
        type: 'minLength',
        value: 2,
        message: 'Title must be at least 2 characters',
      },
      {
        type: 'maxLength',
        value: 500,
        message: 'Title must not exceed 500 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-:?!]+$/,
        message: 'Title contains invalid characters',
      },
    ],
  },
  {
    key: 'publisher',
    label: 'Publisher/Conference',
    type: 'text',
    required: false,
    placeholder: 'e.g., IEEE Transactions on Medical Imaging',
    helperText: 'Publisher, journal, or conference name',
    gridWidth: 8,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'maxLength',
        value: 255,
        message: 'Publisher must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-:]+$/,
        message: 'Publisher contains invalid characters',
      },
    ],
  },
  {
    key: 'publication_date',
    label: 'Publication Date',
    type: 'date',
    required: false,
    helperText: 'When the publication was released',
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
    key: 'url',
    label: 'URL',
    type: 'url',
    required: false,
    placeholder: 'e.g., https://doi.org/10.1234/example',
    helperText: 'Link to the publication (DOI, arXiv, etc.)',
    gridWidth: 12,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'url',
        message: 'Please enter a valid URL',
      },
      {
        type: 'maxLength',
        value: 500,
        message: 'URL must not exceed 500 characters',
      },
    ],
  },
  {
    key: 'description',
    label: 'Description',
    type: 'textarea',
    required: false,
    placeholder: 'Describe the publication, your contribution, and its impact...',
    helperText: 'Brief description or abstract',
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
    label: 'Key Points',
    type: 'highlights',
    required: false,
    helperText: 'Add bullet points for key findings or contributions',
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
 * Publications Section Schema
 * 
 * Type: 'list' - Multiple publication items per user
 */
export const publicationsSchema: SectionSchema<PublicationItem> = {
  id: 'publications',
  title: 'Publications',
  icon: MenuBookIcon,
  type: 'list',
  fields: publicationsFields,
  
  // Card display functions
  cardTitle: (item: PublicationItem) => {
    return item.title || 'Untitled Publication';
  },
  
  cardSubtitle: (item: PublicationItem) => {
    return item.publisher || 'No publisher specified';
  },
  
  cardSummary: (item: PublicationItem) => {
    if (item.publication_date) {
      try {
        return format(parseISO(item.publication_date), 'MMMM yyyy');
      } catch {
        return item.publication_date;
      }
    }
    return '';
  },
  
  // Section-level validation
  validate: (item: PublicationItem) => {
    const errors = [];
    
    // Validate required fields
    if (!item.title || item.title.trim().length === 0) {
      errors.push({
        field: 'title',
        message: 'Title is required',
        rule: 'required' as const,
      });
    }
    
    // Validate URL format
    if (item.url) {
      try {
        new URL(item.url);
      } catch {
        errors.push({
          field: 'url',
          message: 'Please enter a valid URL',
          rule: 'url' as const,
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
  
  description: 'Add your published works, papers, and articles.',
  enabled: true,
  order: 7,
};

export default publicationsSchema;
