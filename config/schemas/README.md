# Profile Section Schemas

This directory contains schema definitions for the profile versioning system. Each schema defines the structure, validation, and display logic for a profile section.

## Overview

The schema-driven UI system allows us to define profile sections declaratively, eliminating the need for custom components per section. Each schema specifies:

- **Field definitions**: Types, validation, layout, and formatting
- **Display logic**: How items appear in cards and comparisons
- **Validation rules**: Field-level and section-level validation
- **UI behavior**: Single-item vs. list-item sections

## Schema Structure

```typescript
interface SectionSchema<T> {
  id: string;                    // Unique identifier (matches backend enum)
  title: string;                 // Display title
  icon: React.ComponentType;     // MUI icon component
  type: 'single' | 'list';       // Section type
  fields: FieldDefinition[];     // Field definitions
  
  // For 'list' type sections
  cardTitle?: (item: T) => string;
  cardSubtitle?: (item: T) => string;
  cardSummary?: (item: T) => string;
  
  // For 'single' type sections
  singleItemTitle?: string;
  
  // Validation
  validate?: (item: T) => ValidationError[];
  
  // Display options
  description?: string;
  enabled?: boolean;
  order?: number;
}
```

## Section Types

### List Type (`type: 'list'`)

Multiple items per user. Examples: Experience, Education, Projects.

**Features:**
- "Add New" button
- Each item is a card
- Delete button per item
- Unique `canonical_id` per item

**Required functions:**
- `cardTitle(item)` - Main title in card view
- `cardSubtitle(item)` - Subtitle in card view
- `cardSummary(item)` - Summary line in card view

### Single Type (`type: 'single'`)

One item per user. Examples: About Me, Skills Summary.

**Features:**
- No "Add New" button
- Edit in place
- No delete button
- Fixed `canonical_id` per user

**Required properties:**
- `singleItemTitle` - Title for the single item

## Field Types

| Type | Description | Example |
|------|-------------|---------|
| `text` | Single-line text | Job title, company name |
| `textarea` | Multi-line text | Description, summary |
| `email` | Email with validation | user@example.com |
| `phone` | Phone number | +1 (555) 123-4567 |
| `url` | URL with validation | https://example.com |
| `date` | Single date picker | Start date, end date |
| `dateRange` | Date range (start/end) | Employment period |
| `select` | Single select dropdown | Proficiency level |
| `multiSelect` | Multiple select | Skills, technologies |
| `number` | Numeric input | GPA, years of experience |
| `boolean` | Checkbox/toggle | Currently employed |
| `richText` | Rich text editor | Formatted description |
| `highlights` | Array of bullet points | Key achievements |
| `links` | Array of key-value pairs | Portfolio links |
| `metadata` | JSON object editor | Custom fields |

## Field Definition

```typescript
interface FieldDefinition {
  key: string;                   // Property name in data object
  label: string;                 // Display label
  type: FieldType;               // Field type
  required?: boolean;            // Is required?
  placeholder?: string;          // Placeholder text
  helperText?: string;           // Helper text below field
  validation?: ValidationRule[]; // Validation rules
  gridWidth?: number;            // Grid width (1-12)
  showInCard?: boolean;          // Show in card view?
  showInComparison?: boolean;    // Show in comparison view?
  format?: (value) => string;    // Format for display
  parse?: (value) => any;        // Parse for editing
  // ... more options
}
```

## Validation

### Field-Level Validation

Defined in `validation` array:

```typescript
{
  key: 'job_title',
  validation: [
    { type: 'required', message: 'Job title is required' },
    { type: 'minLength', value: 2, message: 'Too short' },
    { type: 'maxLength', value: 100, message: 'Too long' },
  ],
}
```

### Section-Level Validation

Defined in `validate` function:

```typescript
validate: (item) => {
  const errors = [];
  if (item.end_date < item.start_date) {
    errors.push({
      field: 'end_date',
      message: 'End date must be after start date',
      rule: 'custom',
    });
  }
  return errors;
}
```

## Grid Layout

Fields use a 12-column grid system. Specify `gridWidth` to control layout:

```typescript
{ key: 'job_title', gridWidth: 6 },    // Half width
{ key: 'company_name', gridWidth: 6 }, // Half width
{ key: 'description', gridWidth: 12 }, // Full width
```

On mobile, all fields become full width automatically.

## Display Functions

### cardTitle

Returns the main title for card view:

```typescript
cardTitle: (item) => item.job_title || 'Untitled Position'
```

### cardSubtitle

Returns the subtitle for card view:

```typescript
cardSubtitle: (item) => item.company_name || 'Unknown Company'
```

### cardSummary

Returns the summary line for card view:

```typescript
cardSummary: (item) => {
  const start = format(item.start_date, 'MMM yyyy');
  const end = item.end_date ? format(item.end_date, 'MMM yyyy') : 'Present';
  return `${start} - ${end} • ${item.location || 'Remote'}`;
}
```

## Creating a New Schema

1. **Create schema file**: `[section-name].schema.ts`
2. **Define fields**: Array of `FieldDefinition`
3. **Create schema**: `SectionSchema<DataType>`
4. **Export schema**: Named export
5. **Update index**: Add to barrel export and registry

### Example Template

```typescript
import { SectionSchema, FieldDefinition } from '@/types/profile-schema.types';
import { DataType } from '@/types/cv-content.types';
import IconComponent from '@mui/icons-material/Icon';

const fields: FieldDefinition[] = [
  {
    key: 'field_name',
    label: 'Field Label',
    type: 'text',
    required: true,
    gridWidth: 12,
    showInCard: true,
    showInComparison: true,
  },
  // ... more fields
];

export const sectionSchema: SectionSchema<DataType> = {
  id: 'section_id',
  title: 'Section Title',
  icon: IconComponent,
  type: 'list', // or 'single'
  fields,
  
  // For list type
  cardTitle: (item) => item.title,
  cardSubtitle: (item) => item.subtitle,
  cardSummary: (item) => item.summary,
  
  // For single type
  // singleItemTitle: 'Your Profile',
  
  validate: (item) => {
    // Custom validation logic
    return [];
  },
  
  description: 'Section description',
  enabled: true,
  order: 1,
};
```

## Usage

### Import Schema

```typescript
import { experienceSchema } from '@/config/schemas';
```

### Dynamic Schema Loading

```typescript
import { getSchema } from '@/config/schemas';

const schema = await getSchema('experience');
```

### Render with DynamicSection

```typescript
<DynamicSection schema={experienceSchema} userId={userId} />
```

## Best Practices

1. **Keep schemas focused**: One schema per section
2. **Use type safety**: Import data types from `cv-content.types.ts`
3. **Validate thoroughly**: Add both field and section-level validation
4. **Format dates consistently**: Use `date-fns` for date formatting
5. **Provide helpful text**: Add placeholders and helper text
6. **Test validation**: Ensure validation catches edge cases
7. **Document custom logic**: Add comments for complex validation

## References

- Type Definitions: `frontend/types/profile-schema.types.ts`
- Data Types: `frontend/types/cv-content.types.ts`
- Backend Schema: `backend/prisma/schema.prisma`
