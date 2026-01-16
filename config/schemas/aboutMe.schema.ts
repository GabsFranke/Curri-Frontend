/**
 * About Me Section Schema
 * 
 * Single-item section for user's personal information and professional summary.
 * 
 * @see frontend/types/profile-schema.types.ts
 */

import { SectionSchema, FieldDefinition } from '@/types/profile-schema.types';
import PersonIcon from '@mui/icons-material/Person';

/**
 * About Me item type (matches backend ProfileAboutMe model)
 */
export interface AboutMeItem {
  name: string;
  lastName: string;
  location?: string;
  email?: string;
  phone?: string;
  description?: string;
  metadata?: Record<string, unknown>;
  highlights?: string[];
  links?: Array<{ key: string; value: string }>;
  display_order?: number;
}

/**
 * Field definitions for About Me section
 */
const aboutMeFields: FieldDefinition[] = [
  {
    key: 'name',
    label: 'First Name',
    type: 'text',
    required: true,
    placeholder: 'e.g., John',
    helperText: 'Your first name',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'First name is required',
      },
      {
        type: 'minLength',
        value: 1,
        message: 'First name must be at least 1 character',
      },
      {
        type: 'maxLength',
        value: 100,
        message: 'First name must not exceed 100 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ\s'-]+$/,
        message: 'First name can only contain letters, spaces, hyphens, and apostrophes',
      },
    ],
  },
  {
    key: 'lastName',
    label: 'Last Name',
    type: 'text',
    required: true,
    placeholder: 'e.g., Doe',
    helperText: 'Your last name',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'Last name is required',
      },
      {
        type: 'minLength',
        value: 1,
        message: 'Last name must be at least 1 character',
      },
      {
        type: 'maxLength',
        value: 100,
        message: 'Last name must not exceed 100 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ\s'-]+$/,
        message: 'Last name can only contain letters, spaces, hyphens, and apostrophes',
      },
    ],
  },
  {
    key: 'email',
    label: 'Email',
    type: 'email',
    required: false,
    placeholder: 'e.g., john.doe@example.com',
    helperText: 'Your professional email address',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'email',
        message: 'Please enter a valid email address',
      },
      {
        type: 'maxLength',
        value: 255,
        message: 'Email must not exceed 255 characters',
      },
    ],
  },
  {
    key: 'phone',
    label: 'Phone',
    type: 'phone',
    required: false,
    placeholder: 'e.g., +1 (555) 123-4567',
    helperText: 'Your contact phone number',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'phone',
        message: 'Please enter a valid phone number (e.g., +1 555-123-4567)',
      },
      {
        type: 'maxLength',
        value: 50,
        message: 'Phone must not exceed 50 characters',
      },
    ],
  },
  {
    key: 'location',
    label: 'Location',
    type: 'text',
    required: false,
    placeholder: 'e.g., San Francisco, CA',
    helperText: 'Your city and state/country',
    gridWidth: 12,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'maxLength',
        value: 255,
        message: 'Location must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s,.-]+$/,
        message: 'Location can only contain letters, numbers, spaces, commas, periods, and hyphens',
      },
    ],
  },
  {
    key: 'description',
    label: 'Professional Summary',
    type: 'textarea',
    required: false,
    placeholder: 'Write a brief professional summary about yourself...',
    helperText: 'A concise overview of your professional background and goals',
    gridWidth: 12,
    showInCard: true,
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
    label: 'Key Highlights',
    type: 'highlights',
    required: false,
    helperText: 'Add bullet points highlighting your key strengths and achievements',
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
    key: 'links',
    label: 'Links',
    type: 'links',
    required: false,
    helperText: 'Add links to your portfolio, LinkedIn, GitHub, etc.',
    gridWidth: 12,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'custom',
        message: 'Each link must have a label and valid URL',
        validator: (value: unknown) => {
          if (!value || !Array.isArray(value)) return true;
          return value.every(
            (link: { key: string; value: string }) =>
              typeof link.key === 'string' &&
              link.key.length > 0 &&
              typeof link.value === 'string' &&
              link.value.length > 0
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
];

/**
 * About Me Section Schema
 * 
 * Type: 'single' - One item per user
 * 
 * Features:
 * - Single item per user (no add/delete)
 * - Version tracking for the single item
 * - Full-width card display
 * - Inline editing and comparison
 */
export const aboutMeSchema: SectionSchema<AboutMeItem> = {
  id: 'aboutMe',
  title: 'About Me',
  icon: PersonIcon,
  type: 'single',
  fields: aboutMeFields,
  
  // Single item title
  singleItemTitle: 'Your Profile',
  
  // Section-level validation
  validate: (item: AboutMeItem) => {
    const errors = [];
    
    // Validate required fields
    if (!item.name || item.name.trim().length === 0) {
      errors.push({
        field: 'name',
        message: 'First name is required',
        rule: 'required' as const,
      });
    } else if (!/^[a-zA-ZÀ-ÿ\s'-]+$/.test(item.name)) {
      errors.push({
        field: 'name',
        message: 'First name can only contain letters, spaces, hyphens, and apostrophes',
        rule: 'pattern' as const,
      });
    }
    
    if (!item.lastName || item.lastName.trim().length === 0) {
      errors.push({
        field: 'lastName',
        message: 'Last name is required',
        rule: 'required' as const,
      });
    } else if (!/^[a-zA-ZÀ-ÿ\s'-]+$/.test(item.lastName)) {
      errors.push({
        field: 'lastName',
        message: 'Last name can only contain letters, spaces, hyphens, and apostrophes',
        rule: 'pattern' as const,
      });
    }
    
    // Validate email format
    if (item.email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(item.email)) {
        errors.push({
          field: 'email',
          message: 'Please enter a valid email address',
          rule: 'email' as const,
        });
      }
    }
    
    // Validate location format
    if (item.location) {
      if (!/^[a-zA-ZÀ-ÿ0-9\s,.-]+$/.test(item.location)) {
        errors.push({
          field: 'location',
          message: 'Location can only contain letters, numbers, spaces, commas, periods, and hyphens',
          rule: 'pattern' as const,
        });
      }
    }
    
    // Validate phone format
    if (item.phone) {
      // Requires at least 7 digits and only valid phone characters
      const digitCount = (item.phone.match(/\d/g) || []).length;
      if (digitCount < 7 || !/^[\+\d\s\-\(\)\.]+$/.test(item.phone)) {
        errors.push({
          field: 'phone',
          message: 'Please enter a valid phone number (e.g., +1 555-123-4567)',
          rule: 'phone' as const,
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
    
    // Validate links
    if (item.links && Array.isArray(item.links)) {
      item.links.forEach((link, index) => {
        if (!link.key || link.key.trim().length === 0) {
          errors.push({
            field: `links[${index}].key`,
            message: 'Link label is required',
            rule: 'required' as const,
          });
        }
        if (!link.value || link.value.trim().length === 0) {
          errors.push({
            field: `links[${index}].value`,
            message: 'Link URL is required',
            rule: 'required' as const,
          });
        }
      });
    }
    
    return errors;
  },
  
  description: 'Your personal information and professional summary.',
  enabled: true,
  order: 0,
};

export default aboutMeSchema;
