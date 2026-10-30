# Dynamic Profile Components

This directory contains schema-driven dynamic components for the profile versioning system.

## Overview

The dynamic components system allows profile sections to be rendered from declarative schemas instead of requiring custom components for each section. This dramatically reduces code duplication and makes the system more maintainable.

## Components

### DynamicField

Universal field component for edit mode that renders appropriate input components based on field type.

**Note**: This component is now primarily used in comparison view. For card views, use `DynamicFieldInline` instead.

### DynamicFieldView

Universal field component for view mode that renders field values in read-only format based on field type.

**Note**: This component is now primarily used in comparison view. For card views, use `DynamicFieldInline` instead.

### DynamicFieldInline

**NEW**: Universal inline-editable field component that combines view and edit modes. Click any field to edit it directly without switching the entire card to edit mode.

**Features:**
- Click to edit individual fields
- No mode switching - edit one field at a time
- Validation before save
- Keyboard shortcuts (Enter to save, Escape to cancel)
- Automatic save on blur
- Mobile responsive
- Accessibility support

**Usage:**

```tsx
import { DynamicFieldInline } from '@/components/dashboard/profile/dynamic';

<DynamicFieldInline
  field={fieldDefinition}
  value={currentValue}
  onChange={async (newValue) => {
    await updateField(newValue);
  }}
  errors={validationErrors}
  disabled={isSaving}
  compact
/>
```

### VersionTimeline

Timeline component that displays version history for profile items with restore functionality.

### DynamicComparisonView

Universal comparison component that shows field-by-field comparison between two versions of a profile item.

**Supported Field Types:**

- **Text-based**: `text`, `textarea`, `email`, `phone`, `url`
- **Numeric**: `number`
- **Boolean**: `boolean` (checkbox)
- **Date**: `date`, `dateRange`
- **Selection**: `select`, `multiSelect`
- **Rich Content**: `richText`
- **Arrays**: `highlights` (array of strings), `links` (array of key-value pairs)
- **Structured**: `metadata` (JSON object)

**Features:**

- ✅ Validation and error display
- ✅ Accessibility (ARIA labels, keyboard navigation)
- ✅ Mobile responsive
- ✅ Consistent MUI styling
- ✅ Compact mode support
- ✅ Disabled state handling

**Usage (DynamicField - Edit Mode):**

```tsx
import { DynamicField } from '@/components/dashboard/profile/dynamic';
import { FieldDefinition } from '@/types/profile-schema.types';

const field: FieldDefinition = {
  key: 'job_title',
  label: 'Job Title',
  type: 'text',
  required: true,
  placeholder: 'e.g., Senior Software Engineer',
};

<DynamicField
  field={field}
  value={formData.job_title}
  onChange={(value) => setFormData({ ...formData, job_title: value })}
  errors={validationErrors}
/>
```

**Usage (DynamicFieldView - View Mode):**

```tsx
import { DynamicFieldView } from '@/components/dashboard/profile/dynamic';
import { FieldDefinition } from '@/types/profile-schema.types';

const field: FieldDefinition = {
  key: 'job_title',
  label: 'Job Title',
  type: 'text',
  format: (value) => value.toUpperCase(), // Optional custom formatter
};

<DynamicFieldView
  field={field}
  value={item.job_title}
  compact={false}
  showEmpty={true}
/>
```

## Architecture

The dynamic components follow a schema-driven architecture:

1. **Schema Definition** (`frontend/config/schemas/`) - Declarative field definitions
2. **Type System** (`frontend/types/profile-schema.types.ts`) - TypeScript types for schemas
3. **Dynamic Components** (this directory) - Universal rendering components
4. **Validation** - Schema-based validation rules

## Testing

Comprehensive test coverage for all field types:

```bash
# Test edit mode component
npm test -- DynamicField.test.tsx

# Test view mode component
npm test -- DynamicFieldView.test.tsx
```

**DynamicField Test Coverage:**
- All field type rendering
- Input change handling
- Validation error display
- Accessibility features
- Disabled states
- Compact mode

**DynamicFieldView Test Coverage:**
- All field type rendering in read-only mode
- Date formatting
- Link rendering (email, phone, url)
- Boolean display (Yes/No with icons)
- Array rendering (highlights, links, multiSelect)
- Empty state handling
- Custom format functions
- Label visibility control

## Related Documentation

- [Schema Type Definitions](../../../types/profile-schema.types.ts)
- [Schema Definitions](../../../config/schemas/)

**Supported Field Types:**

- **Text-based**: `text`, `textarea`, `email`, `phone`, `url`
- **Numeric**: `number`
- **Boolean**: `boolean` (checkbox)
- **Date**: `date`, `dateRange`
- **Selection**: `select`, `multiSelect`
- **Rich Content**: `richText`
- **Arrays**: `highlights` (array of strings), `links` (array of key-value pairs)
- **Structured**: `metadata` (JSON object)

**Features:**

- ✅ Version count badge
- ✅ Expandable/collapsible timeline
- ✅ Version number display
- ✅ Creator badges (User, AI, Import)
- ✅ Timestamp display (relative format)
- ✅ Current version highlighting
- ✅ Restore functionality for non-current versions
- ✅ Loading state support
- ✅ Mobile responsive (horizontal scroll)
- ✅ Accessibility (ARIA labels, keyboard navigation)

**Usage:**

```tsx
import { VersionTimeline } from '@/components/dashboard/profile/dynamic';

const versions = [
  {
    id: 'v1',
    version: 1,
    created_by: 'USER',
    created_at: new Date('2024-01-01T10:00:00Z'),
    status: 'SUPERSEDED',
    user_approved: true,
    user_edited: true,
  },
  {
    id: 'v2',
    version: 2,
    created_by: 'AGENT',
    created_at: new Date('2024-01-02T10:00:00Z'),
    status: 'ACTIVE',
    user_approved: true,
    user_edited: false,
  },
];

<VersionTimeline
  versions={versions}
  currentVersionId="v2"
  onRestore={(versionId) => handleRestore(versionId)}
  isRestoring={false}
/>
```

**Props:**

- `versions`: Array of version objects with metadata
- `currentVersionId`: ID of the currently active version
- `onRestore`: Optional callback when restore button is clicked
- `isRestoring`: Optional loading state for restore operation

**Behavior:**

- Timeline is hidden if only one version exists
- Timeline is collapsed by default
- Versions are displayed in descending order (newest first)
- Current version is highlighted with a "Current" badge
- Restore button is only shown for non-current, non-archived versions
- On mobile, timeline scrolls horizontally

**Supported Field Types:**

- **Text-based**: `text`, `textarea`, `email`, `phone`, `url`
- **Numeric**: `number`
- **Boolean**: `boolean` (checkbox)
- **Date**: `date`, `dateRange`
- **Selection**: `select`, `multiSelect`
- **Rich Content**: `richText`
- **Arrays**: `highlights` (array of strings), `links` (array of key-value pairs)
- **Structured**: `metadata` (JSON object)

**Features:**

- ✅ Version selector dropdowns (from/to)
- ✅ Inline diff view showing only changed fields
- ✅ Side-by-side comparison with color coding
- ✅ Red highlight for removed content (with strikethrough)
- ✅ Green highlight for added content
- ✅ Compact view that only shows what changed
- ✅ Summary of changed fields count
- ✅ Creator badges for each version
- ✅ Mobile responsive (stacks vertically)
- ✅ Accessibility (ARIA labels, keyboard navigation)

**Usage:**

```tsx
import { DynamicComparisonView } from '@/components/dashboard/profile/dynamic';
import { experienceSchema } from '@/config/schemas';

const versions = [
  {
    id: 'v1',
    version: 1,
    created_by: 'USER',
    created_at: '2024-01-01T10:00:00Z',
    status: 'SUPERSEDED',
    user_approved: true,
    user_edited: true,
    data: { job_title: 'Software Developer', ... },
  },
  {
    id: 'v2',
    version: 2,
    created_by: 'AGENT',
    created_at: '2024-01-02T10:00:00Z',
    status: 'ACTIVE',
    user_approved: false,
    user_edited: false,
    data: { job_title: 'Senior Software Developer', ... },
  },
];

<DynamicComparisonView
  versions={versions}
  fields={experienceSchema.fields}
  onVersionChange={(oldId, newId) => console.log('Comparing:', oldId, newId)}
/>
```

**Props:**

- `versions`: Array of version objects with data snapshots
- `fields`: Field definitions from schema
- `initialOldVersionId`: Optional initial old version (defaults to second newest)
- `initialNewVersionId`: Optional initial new version (defaults to newest)
- `onVersionChange`: Optional callback when version selection changes
- `className`: Optional additional CSS class

**Behavior:**

- Defaults to comparing newest and second newest versions
- Only shows fields that have changed (inline diff)
- Red box with strikethrough for removed content
- Green box for added content
- Side-by-side layout on desktop, stacked on mobile
- Displays summary with count of changed fields
- Filters out fields with `showInComparison: false`
- Handles missing versions gracefully
- Requires at least 2 versions to display

## Future Components

The following components are planned for the dynamic system:

- ✅ **DynamicFieldView** - Read-only field display component (COMPLETED)
- ✅ **VersionTimeline** - Version history timeline (COMPLETED)
- ✅ **DynamicComparisonView** - Inline diff version comparison (COMPLETED)
- **DynamicItemCard** - Card component for list items
- **DynamicSingleItemCard** - Card component for single items
- **DynamicSection** - Section container component

## Contributing

When adding new field types:

1. Add the field type to `FieldType` in `profile-schema.types.ts`
2. Implement the rendering logic in `DynamicField.tsx`
3. Add test cases in `__tests__/DynamicField.test.tsx`
4. Update this README with the new field type


## DynamicSection

Universal section container component that renders profile sections with accordion layout.

**Status**: ✅ Implemented

**Features:**

- ✅ Accordion layout with expand/collapse
- ✅ Section header with icon, title, and description
- ✅ Item count badges (total, drafts, conflicts)
- ✅ Type-aware rendering (single vs list)
- ✅ View mode toggle (list/grid)
- ✅ Filter controls (all/active/drafts/conflicts)
- ✅ Draft banner with bulk actions
- ✅ Add New button (list types only)
- ✅ Empty state handling
- ✅ Loading and error states
- ✅ Mobile responsive

**Usage:**

```tsx
import { DynamicSection } from '@/components/dashboard/profile/dynamic';
import { experienceSchema } from '@/config/schemas';

function ProfileView() {
  return (
    <Stack spacing={2}>
      <DynamicSection
        schema={experienceSchema}
        sectionType="experience"
        defaultExpanded={true}
      />
      {/* More sections... */}
    </Stack>
  );
}
```

**Props:**

- `schema`: SectionSchema definition
- `sectionType`: Section type identifier (matches backend enum)
- `loading`: Optional loading state
- `defaultExpanded`: Whether accordion is expanded by default (default: true)
- `className`: Optional additional CSS class

**Accordion Header:**

- Section icon with colored background
- Section title and description
- Item count badge (total items)
- Draft count badge (if drafts exist)
- Conflict count badge (if conflicts exist)
- Expand/collapse icon

**Accordion Content:**

- Error alert (if error exists)
- Draft banner with Accept All/Reject All buttons
- Controls bar (list types only):
  - View mode toggle (list/grid)
  - Filter dropdown (all/active/drafts/conflicts)
  - Add New button
- Section items (DynamicItemCard or DynamicSingleItemCard)

## DynamicItemCard

Universal card component for list-type profile sections with inline editing support.

**Status**: ✅ Implemented with inline editing (Updated)

**Features:**

- ✅ **Inline editing** - Click any field to edit it directly
- ✅ **Show/hide additional fields** - Toggle button to reveal hidden fields
- ✅ Two display modes: view, compare (edit mode removed)
- ✅ State badges for draft/conflict states
- ✅ Integrated version timeline
- ✅ Context-aware action bar
- ✅ Validation before save
- ✅ Mobile responsive
- ✅ Optimistic updates
- ✅ Error handling with rollback

**Key Changes:**
- Removed separate "Edit" mode - all fields are now inline-editable
- Added "Show additional fields" toggle for fields with `showInCard: false`
- Fields are disabled when item is in draft or conflict state
- Each field saves independently on change

**Usage:**

```tsx
import { DynamicItemCard } from '@/components/dashboard/profile/dynamic';
import { experienceSchema } from '@/config/schemas';
import { useVersionStore } from '@/store/versionStore';

function ExperienceSection() {
  const { sections, updateItem, deleteItem, acceptDraft, rejectDraft } = useVersionStore();
  const activeItems = sections['experience']?.active || [];
  
  return (
    <Stack spacing={2}>
      {activeItems.map(item => (
        <DynamicItemCard
          key={item.version.id}
          item={item}
          schema={experienceSchema}
          onUpdate={async (data) => {
            await updateItem(item.version.id, data);
          }}
          onDelete={async () => {
            await deleteItem(item.version.canonical_id);
          }}
          onAccept={async () => {
            await acceptDraft(item.version.id);
          }}
          onReject={async () => {
            await rejectDraft(item.version.id);
          }}
        />
      ))}
    </Stack>
  );
}
```

**Props:**

- `item`: ProfileItem with version metadata
- `schema`: SectionSchema definition
- `onUpdate`: Optional callback for updating item data
- `onDelete`: Optional callback for deleting item
- `onAccept`: Optional callback for accepting draft
- `onReject`: Optional callback for rejecting draft
- `onResolveConflict`: Optional callback for resolving conflicts
- `loading`: Optional loading state
- `className`: Optional additional CSS class

**Display Modes:**

1. **View Mode** (default)
   - Shows read-only field values using DynamicFieldView
   - Displays version timeline if multiple versions exist
   - Action buttons based on item state

2. **Edit Mode**
   - Shows editable fields using DynamicField
   - Real-time validation
   - Save/Cancel buttons
   - Smooth transitions

3. **Compare Mode**
   - Shows DynamicComparisonView
   - Version selector dropdowns
   - Highlighted changes
   - Back to view button

**Item States:**

1. **Active (User)**: Standard active item
   - Border: 1px solid divider
   - Actions: Edit, Compare, Delete

2. **Draft (Agent)**: AI-suggested changes
   - Border: 2px solid info.main
   - Badge: "AI Suggested" (blue)
   - Actions: Accept, Reject, Compare

3. **Draft (User)**: Unsaved user changes
   - Border: 2px solid warning.main
   - Badge: "Unsaved" (orange)
   - Actions: Accept, Reject, Compare

4. **Conflict**: Multiple drafts for same item
   - Border: 2px solid error.main
   - Badge: "Conflict" (red)
   - Actions: Resolve Conflict

5. **Edit Mode**: Currently being edited
   - Border: 2px solid primary.main
   - Actions: Save, Cancel

**Validation:**

- Field-level validation (required, pattern, custom)
- Schema-level validation
- Real-time error display
- Prevents save if validation fails
- Clear error messages in alert and field helper text

## Testing

Run all dynamic component tests:

```bash
# Run all tests
npm test -- dynamic

# Run specific component tests
npm test -- DynamicField.test.tsx
npm test -- DynamicFieldView.test.tsx
npm test -- VersionTimeline.test.tsx
npm test -- DynamicComparisonView.test.tsx
npm test -- DynamicItemCard.test.tsx
```

