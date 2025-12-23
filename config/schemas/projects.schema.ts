/**
 * Projects Section Schema
 * 
 * Defines the structure, validation, and display logic for project items.
 * 
 * @see frontend/types/profile-schema.types.ts
 */

import { SectionSchema, FieldDefinition } from '@/types/profile-schema.types';
import FolderIcon from '@mui/icons-material/Folder';

/**
 * Project item type (matches backend ProfileProject model)
 */
export interface ProjectItem {
  id?: string;
  project_name: string;
  role?: string;
  project_url?: string;
  description?: string;
  metadata?: Record<string, unknown>;
  highlights?: string[];
  display_order?: number;
}

/**
 * Field definitions for Projects section
 */
const projectsFields: FieldDefinition[] = [
  {
    key: 'project_name',
    label: 'Project Name',
    type: 'text',
    required: true,
    placeholder: 'e.g., E-commerce Platform',
    helperText: 'Name of the project',
    gridWidth: 8,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'Project name is required',
      },
      {
        type: 'minLength',
        value: 2,
        message: 'Project name must be at least 2 characters',
      },
      {
        type: 'maxLength',
        value: 255,
        message: 'Project name must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-:]+$/,
        message: 'Project name contains invalid characters',
      },
    ],
  },
  {
    key: 'role',
    label: 'Your Role',
    type: 'text',
    required: false,
    placeholder: 'e.g., Lead Developer',
    helperText: 'Your role in the project',
    gridWidth: 4,
    showInCard: true,
    showInComparison: true,
    validation: [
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
    key: 'project_url',
    label: 'Project URL',
    type: 'url',
    required: false,
    placeholder: 'e.g., https://github.com/username/project',
    helperText: 'Link to the project (website, repository, etc.)',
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
        message: 'Project URL must not exceed 500 characters',
      },
    ],
  },
  {
    key: 'description',
    label: 'Description',
    type: 'textarea',
    required: false,
    placeholder: 'Describe the project, your role, technologies used, and outcomes...',
    helperText: 'Overview of the project and your contributions',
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
    label: 'Key Achievements',
    type: 'highlights',
    required: false,
    helperText: 'Add bullet points for key achievements and outcomes',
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
 * Projects Section Schema
 * 
 * Type: 'list' - Multiple project items per user
 */
export const projectsSchema: SectionSchema<ProjectItem> = {
  id: 'projects',
  title: 'Projects',
  icon: FolderIcon,
  type: 'list',
  fields: projectsFields,
  
  // Card display functions
  cardTitle: (item: ProjectItem) => {
    return item.project_name || 'Untitled Project';
  },
  
  cardSubtitle: (item: ProjectItem) => {
    return item.role || 'No role specified';
  },
  
  cardSummary: (item: ProjectItem) => {
    if (item.project_url) {
      try {
        const url = new URL(item.project_url);
        return url.hostname;
      } catch {
        return item.project_url;
      }
    }
    return '';
  },
  
  // Section-level validation
  validate: (item: ProjectItem) => {
    const errors = [];
    
    // Validate required fields
    if (!item.project_name || item.project_name.trim().length === 0) {
      errors.push({
        field: 'project_name',
        message: 'Project name is required',
        rule: 'required' as const,
      });
    }
    
    // Validate URL format
    if (item.project_url) {
      try {
        new URL(item.project_url);
      } catch {
        errors.push({
          field: 'project_url',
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
  
  description: 'Add your notable projects and contributions.',
  enabled: true,
  order: 6,
};

export default projectsSchema;
