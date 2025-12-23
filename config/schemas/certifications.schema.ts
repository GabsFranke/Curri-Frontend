/**
 * Certifications Section Schema
 * 
 * Defines the structure, validation, and display logic for certification items.
 * 
 * @see frontend/types/profile-schema.types.ts
 */

import { SectionSchema, FieldDefinition } from '@/types/profile-schema.types';
import CardMembershipIcon from '@mui/icons-material/CardMembership';
import { format, parseISO } from 'date-fns';

/**
 * Certification item type (matches backend ProfileCertification model)
 */
export interface CertificationItem {
  id?: string;
  name: string;
  issuing_organization: string;
  issue_date?: string;
  expiration_date?: string;
  credential_id?: string;
  credential_url?: string;
  display_order?: number;
}

/**
 * Field definitions for Certifications section
 */
const certificationsFields: FieldDefinition[] = [
  {
    key: 'name',
    label: 'Certification Name',
    type: 'text',
    required: true,
    placeholder: 'e.g., AWS Certified Solutions Architect',
    helperText: 'Name of the certification',
    gridWidth: 12,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'Certification name is required',
      },
      {
        type: 'minLength',
        value: 2,
        message: 'Certification name must be at least 2 characters',
      },
      {
        type: 'maxLength',
        value: 255,
        message: 'Certification name must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-:]+$/,
        message: 'Certification name contains invalid characters',
      },
    ],
  },
  {
    key: 'issuing_organization',
    label: 'Issuing Organization',
    type: 'text',
    required: true,
    placeholder: 'e.g., Amazon Web Services',
    helperText: 'Organization that issued the certification',
    gridWidth: 12,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'Issuing organization is required',
      },
      {
        type: 'minLength',
        value: 2,
        message: 'Issuing organization must be at least 2 characters',
      },
      {
        type: 'maxLength',
        value: 255,
        message: 'Issuing organization must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-]+$/,
        message: 'Issuing organization contains invalid characters',
      },
    ],
  },
  {
    key: 'issue_date',
    label: 'Issue Date',
    type: 'date',
    required: false,
    helperText: 'When the certification was issued',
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
    key: 'expiration_date',
    label: 'Expiration Date',
    type: 'date',
    required: false,
    helperText: 'Leave blank if no expiration',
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
      if (!value || typeof value !== 'string') return 'No expiration';
      try {
        return format(parseISO(value), 'MMM yyyy');
      } catch {
        return value;
      }
    },
  },
  {
    key: 'credential_id',
    label: 'Credential ID',
    type: 'text',
    required: false,
    placeholder: 'e.g., ABC123XYZ',
    helperText: 'Unique identifier for the credential',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'maxLength',
        value: 255,
        message: 'Credential ID must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-Z0-9\s\-]+$/,
        message: 'Credential ID can only contain letters, numbers, spaces, and hyphens',
      },
    ],
  },
  {
    key: 'credential_url',
    label: 'Credential URL',
    type: 'url',
    required: false,
    placeholder: 'e.g., https://www.credly.com/badges/...',
    helperText: 'Link to verify the credential',
    gridWidth: 6,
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
        message: 'Credential URL must not exceed 500 characters',
      },
    ],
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
 * Certifications Section Schema
 * 
 * Type: 'list' - Multiple certification items per user
 */
export const certificationsSchema: SectionSchema<CertificationItem> = {
  id: 'certifications',
  title: 'Certifications',
  icon: CardMembershipIcon,
  type: 'list',
  fields: certificationsFields,
  
  // Card display functions
  cardTitle: (item: CertificationItem) => {
    return item.name || 'Untitled Certification';
  },
  
  cardSubtitle: (item: CertificationItem) => {
    return item.issuing_organization || 'Unknown Organization';
  },
  
  cardSummary: (item: CertificationItem) => {
    const parts: string[] = [];
    
    // Issue date
    if (item.issue_date) {
      try {
        const issued = format(parseISO(item.issue_date), 'MMM yyyy');
        parts.push(`Issued ${issued}`);
      } catch {
        parts.push(`Issued ${item.issue_date}`);
      }
    }
    
    // Expiration
    if (item.expiration_date) {
      try {
        const expires = format(parseISO(item.expiration_date), 'MMM yyyy');
        parts.push(`Expires ${expires}`);
      } catch {
        parts.push(`Expires ${item.expiration_date}`);
      }
    } else if (item.issue_date) {
      parts.push('No expiration');
    }
    
    return parts.join(' • ');
  },
  
  // Section-level validation
  validate: (item: CertificationItem) => {
    const errors = [];
    
    // Validate required fields
    if (!item.name || item.name.trim().length === 0) {
      errors.push({
        field: 'name',
        message: 'Certification name is required',
        rule: 'required' as const,
      });
    }
    
    if (!item.issuing_organization || item.issuing_organization.trim().length === 0) {
      errors.push({
        field: 'issuing_organization',
        message: 'Issuing organization is required',
        rule: 'required' as const,
      });
    }
    
    // Validate date logic
    if (item.issue_date && item.expiration_date) {
      try {
        const issue = parseISO(item.issue_date);
        const expiration = parseISO(item.expiration_date);
        if (expiration < issue) {
          errors.push({
            field: 'expiration_date',
            message: 'Expiration date must be after issue date',
            rule: 'custom' as const,
          });
        }
      } catch {
        errors.push({
          field: 'issue_date',
          message: 'Invalid date format',
          rule: 'date' as const,
        });
      }
    }
    
    // Validate URL format
    if (item.credential_url) {
      try {
        new URL(item.credential_url);
      } catch {
        errors.push({
          field: 'credential_url',
          message: 'Please enter a valid URL',
          rule: 'url' as const,
        });
      }
    }
    
    return errors;
  },
  
  description: 'Add your professional certifications and credentials.',
  enabled: true,
  order: 5,
};

export default certificationsSchema;
