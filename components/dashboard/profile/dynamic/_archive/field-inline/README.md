# Field Inline Editing Module

This module provides inline editing functionality for profile fields in the schema-driven versioning UI.

## Structure

```
field-inline/
├── index.ts              # Module exports
├── types.ts              # TypeScript interfaces
├── formatters.ts         # Value formatting utilities
├── validators.ts         # Validation utilities
├── FieldEditMode.tsx     # Edit mode renderer
├── FieldViewMode.tsx     # View mode renderer
└── README.md            # This file
```

## Components

### DynamicFieldInline (Main Component)

The main component that orchestrates inline editing. It manages state and switches between view and edit modes.

**Location**: `../DynamicFieldInline.tsx`

**Features**:
- Click to edit any field inline
- Validation before save
- Keyboard shortcuts (Enter to save, Escape to cancel)
- Mobile responsive
- Accessibility support

### FieldEditMode

Renders the edit interface for a field based on its type.

**Supported Field Types**:
- `text`, `email`, `phone`, `url` - Text inputs
- `textarea`, `richText` - Multi-line text
- `number` - Numeric input
- `boolean` - Checkbox
- `select` - Single select dropdown
- `multiSelect` - Multi-select dropdown with chips
- `date` - Date picker
- `dateRange` - Date range (JSON editor)

### FieldViewMode

Renders the read-only view of a field with appropriate formatting and icons.

**Features**:
- Type-specific icons (email, phone, calendar, etc.)
- Clickable links for URLs, emails, and phone numbers
- Chip display for select/multiSelect
- List formatting for highlights
- Hover effect with edit icon

## Utilities

### Formatters (`formatters.ts`)

- `formatDate(value)` - Format date values
- `formatDateRange(value)` - Format date range objects
- `formatFieldValue(field, value)` - Main formatter that delegates to type-specific formatters

### Validators (`validators.ts`)

- `validateFieldValue(field, value)` - Validate field value against schema rules
- `isEmptyValue(value)` - Check if a value is empty
- `isValidUrl(url)` - Validate URL strings

## Usage

```tsx
import { DynamicFieldInline } from './field-inline';

<DynamicFieldInline
  field={fieldDefinition}
  value={currentValue}
  onChange={handleChange}
  errors={validationErrors}
  disabled={false}
  compact={false}
  hideLabel={false}
  showEmpty={true}
/>
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `field` | `FieldDefinition` | required | Field schema definition |
| `value` | `unknown` | required | Current field value |
| `onChange` | `(value: unknown) => Promise<void>` | required | Save callback |
| `errors` | `ValidationError[]` | `[]` | Validation errors |
| `disabled` | `boolean` | `false` | Disable editing |
| `compact` | `boolean` | `false` | Compact spacing |
| `className` | `string` | - | Additional CSS class |
| `hideLabel` | `boolean` | `false` | Hide field label |
| `showEmpty` | `boolean` | `true` | Show empty state |

## Keyboard Shortcuts

- **Enter** - Save (text fields)
- **Ctrl+Enter** - Save (textarea)
- **Escape** - Cancel editing

## Extending

To add support for a new field type:

1. Add formatting logic in `formatters.ts`
2. Add validation logic in `validators.ts` (if needed)
3. Add edit UI in `FieldEditMode.tsx`
4. Add view UI in `FieldViewMode.tsx`
5. Update the field type in `@/types/profile-schema.types.ts`
