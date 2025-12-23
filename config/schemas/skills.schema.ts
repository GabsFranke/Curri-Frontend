/**
 * Skills Section Schema
 * 
 * Defines the structure, validation, and display logic for individual skill items.
 * 
 * @see frontend/types/profile-schema.types.ts
 */

import { SectionSchema, FieldDefinition } from '@/types/profile-schema.types';
import BuildIcon from '@mui/icons-material/Build';

/**
 * Skill item type (matches backend ProfileSkill model)
 */
export interface SkillItem {
  id?: string;
  skill_name: string;
  category?: string;
  proficiency?: string;
  display_order?: number;
}

/**
 * Field definitions for Skills section
 */
const skillsFields: FieldDefinition[] = [
  {
    key: 'skill_name',
    label: 'Skill Name',
    type: 'text',
    required: true,
    placeholder: 'e.g., JavaScript, Project Management, Public Speaking',
    helperText: 'Name of the skill',
    gridWidth: 6,
    showInCard: true,
    showInComparison: true,
    validation: [
      {
        type: 'required',
        message: 'Skill name is required',
      },
      {
        type: 'minLength',
        value: 2,
        message: 'Skill name must be at least 2 characters',
      },
      {
        type: 'maxLength',
        value: 255,
        message: 'Skill name must not exceed 255 characters',
      },
      {
        type: 'pattern',
        value: /^[a-zA-ZÀ-ÿ0-9\s.,'&()\-+#]+$/,
        message: 'Skill name contains invalid characters',
      },
    ],
  },
  {
    key: 'category',
    label: 'Category',
    type: 'select',
    required: false,
    helperText: 'Skill category or type',
    gridWidth: 3,
    showInCard: true,
    showInComparison: true,
    options: [
      { value: 'Programming Language', label: 'Programming Language' },
      { value: 'Framework', label: 'Framework' },
      { value: 'Tool', label: 'Tool' },
      { value: 'Software', label: 'Software' },
      { value: 'Technical Skill', label: 'Technical Skill' },
      { value: 'Soft Skill', label: 'Soft Skill' },
      { value: 'Language', label: 'Language' },
      { value: 'Other', label: 'Other' },
    ],
    validation: [
      {
        type: 'maxLength',
        value: 255,
        message: 'Category must not exceed 255 characters',
      },
    ],
  },
  {
    key: 'proficiency',
    label: 'Proficiency',
    type: 'select',
    required: false,
    helperText: 'Your proficiency level',
    gridWidth: 3,
    showInCard: true,
    showInComparison: true,
    options: [
      { value: 'Beginner', label: 'Beginner' },
      { value: 'Intermediate', label: 'Intermediate' },
      { value: 'Advanced', label: 'Advanced' },
      { value: 'Expert', label: 'Expert' },
    ],
    validation: [
      {
        type: 'maxLength',
        value: 255,
        message: 'Proficiency must not exceed 255 characters',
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
 * Skills Section Schema
 * 
 * Type: 'list' - Multiple skill items per user
 * Uses custom table view for efficient management of large skill lists
 */
export const skillsSchema: SectionSchema<SkillItem> = {
  id: 'skills',
  title: 'Skills',
  icon: BuildIcon,
  type: 'list',
  fields: skillsFields,
  
  // Use custom table view component instead of default card view
  useCustomComponent: true,
  
  // Card display functions
  cardTitle: (item: SkillItem) => {
    return item.skill_name || 'Untitled Skill';
  },
  
  cardSubtitle: (item: SkillItem) => {
    const parts: string[] = [];
    if (item.category) parts.push(item.category);
    if (item.proficiency) parts.push(item.proficiency);
    return parts.join(' • ') || 'No details';
  },
  
  cardSummary: (_item: SkillItem) => {
    return ''; // Skills don't need a summary line
  },
  
  // Section-level validation
  validate: (item: SkillItem) => {
    const errors = [];
    
    // Validate required fields
    if (!item.skill_name || item.skill_name.trim().length === 0) {
      errors.push({
        field: 'skill_name',
        message: 'Skill name is required',
        rule: 'required' as const,
      });
    }
    
    return errors;
  },
  
  description: 'Add your technical and soft skills.',
  enabled: true,
  order: 3,
};

export default skillsSchema;
