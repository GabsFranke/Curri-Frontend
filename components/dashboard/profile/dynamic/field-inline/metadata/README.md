# Metadata Field Components

Clean, inline metadata editing components that replace the old modal-based MetadataEditor.

## Components

### MetadataViewMode

Enhanced recursive view of metadata (JSON objects) with **full inline editing** - no separate edit mode needed!

**Note**: The old `MetadataEditMode` component has been removed. All editing is now handled inline by `MetadataViewMode`.

**Features**:
- **Inline editing**: Click any key or value to edit it directly
- **Add/delete fields**: Add new fields or delete existing ones with buttons
- **Nested field creation**: Add fields inside objects and arrays at any depth
- **Recursive rendering**: Automatically traverses nested objects and arrays to any depth
- **Collapsible sections**: Complex structures (objects/arrays) can be expanded/collapsed
- **Visual hierarchy**: Subtle indentation (16px per level) and alternating background colors
- **Type-aware formatting**: Different colors for different value types:
  - Strings: primary text color
  - Numbers: info blue (with locale formatting)
  - Booleans: green (true) / red (false)
  - Null/undefined: disabled gray
- **Smart icons**: Object and array icons with item counts
- **Compact mode**: Shows first 3 top-level entries by default with "Show more" option
- **Subtle styling**: Reduced background brightness for better readability
- **Empty state handling**: Shows helpful message with "Add Field" button
- **Null-safe**: Handles null/undefined values gracefully
- **Explicit save**: Press Enter or click checkmark to save (clicking away cancels)

**Usage**:
```tsx
<MetadataViewMode 
  value={{ 
    name: "John",
    age: 30,
    address: {
      street: "123 Main St",
      city: "NYC"
    },
    skills: ["React", "TypeScript"]
  }} 
  compact={false}
  onChange={async (newValue) => {
    await updateMetadata(newValue);
  }}
  readOnly={false}
/>
```

**Inline Editing**:
- Click any **key** to rename it (hover shows underline)
- Click any **value** to edit it (hover shows highlight)
- Press **Enter** or click ✓ to save
- Press **Escape**, click ✗, or click away to cancel
- Hover over a field to see **Edit** and **Delete** buttons
- Click **Add Field** button to add new fields

**Type-Aware Field Creation**:
- Click **"Add Field"** to open a type selection menu
- Choose from 6 JSON types:
  - **String**: Text value (default: "")
  - **Number**: Numeric value (default: 0)
  - **Boolean**: true/false (default: false)
  - **Null**: No value (default: null)
  - **Object**: Nested object (default: {})
  - **Array**: List of values (default: [])
- Each type has appropriate default value and icon

**Nested Field Creation** (NEW):
- Empty objects/arrays show an **"Add Field/Item"** button in the center
- Non-empty objects/arrays have an **"Add"** icon button in the header (appears on hover)
- Type selection menu appears with all 6 types
- New nested fields are immediately editable
- Parent automatically expands when adding nested fields
- Works at any depth level
- Clear visual hierarchy - add button is always in the container's header

**Simplified, Working Behavior**:
- All changes (new and existing fields) save immediately when you press Enter
- No complex optimistic UI - what you see is what's saved
- New fields are added with appropriate default values based on type
- Edit any field (including newly added ones) by clicking on the key or value
- Press **Enter** or click ✓ to save changes
- Press **Escape** or click ✗ to cancel changes
- Nested objects and arrays fully support editing at any depth

**Important**: All changes require explicit save (Enter or checkmark). Clicking away cancels the edit.

**Recursive Structure Example**:
```
📦 address (2 items) object
  ├─ street: "123 Main St"  [click to edit]
  ├─ city: "NYC"            [click to edit]
  └─ [Add Field]            [add nested field]
📋 skills (2 items) array
  ├─ 0: "React"             [click to edit]
  ├─ 1: "TypeScript"        [click to edit]
  └─ [Add Item]             [add array item]
```

**Type Parsing**:
- Strings: Plain text
- Numbers: Auto-parsed from numeric strings
- Booleans: "true"/"false" strings auto-parsed
- Objects/Arrays: JSON strings auto-parsed (e.g., `{"key": "value"}`)

**Read-Only Mode**:
Set `readOnly={true}` to disable all editing features (useful for comparison views).

### AddFieldTypeMenu

Reusable type selection menu for adding new fields (extracted for modularity).

**Features**:
- 6 field types with icons and descriptions
- Context-aware labels (field vs item for arrays)
- Visual icons for each type
- Descriptive secondary text showing default values

**Props**:
- `anchorEl: HTMLElement | null` - Menu anchor element
- `open: boolean` - Menu open state
- `onClose: () => void` - Close callback
- `onSelectType: (type: FieldType) => void` - Type selection callback
- `isArray?: boolean` - Adjusts labels for array context

**Helper Function**:
```tsx
import { getDefaultValueForType } from './AddFieldTypeMenu';

const defaultValue = getDefaultValueForType('string'); // ""
const defaultValue = getDefaultValueForType('object'); // {}
```

### MetadataComparisonView

Side-by-side comparison of metadata objects for version comparison.

**Features**:
- Shows added, removed, and modified fields
- Color-coded changes (green=added, red=removed, yellow=modified)
- Side-by-side old/new values for modified fields
- Sorted by change type
- Handles nested objects

**Usage**:
```tsx
<MetadataComparisonView
  oldValue={{ key1: "old" }}
  newValue={{ key1: "new", key2: "added" }}
/>
```

## Integration

These components are automatically used when a field has `type: 'metadata'`:

### In DynamicFieldView
```tsx
case 'metadata':
  return <MetadataViewMode value={value} compact={compact} />;
```

### In FieldEditMode
```tsx
case 'metadata':
  return <MetadataEditMode value={editValue} onChange={setEditValue} />;
```

### In DynamicComparisonView
The comparison view automatically uses MetadataViewMode through DynamicFieldView, showing both versions side-by-side.

## Comparison with Old MetadataEditor

### Old (Modal-based)
- ❌ Required opening a modal
- ❌ 3 separate tabs (Visual, JSON, Table)
- ❌ Heavy UI with lots of chrome
- ❌ Disconnected from inline editing flow
- ❌ Table view was rarely useful
- ❌ No nested field creation

### New (Inline)
- ✅ Inline editing, no modal
- ✅ Clean, compact UI
- ✅ Integrated with field inline editing
- ✅ Expandable view for many fields
- ✅ Better mobile support
- ✅ **Nested field creation at any depth**
- ✅ **Modular architecture with reusable components**

## Architecture

The component is now modular:

1. **MetadataViewMode**: Main component handling display and editing
2. **MetadataEntry**: Recursive component for individual entries
3. **AddFieldTypeMenu**: Reusable type selection menu
4. **Helper functions**: `getDefaultValueForType()`, `formatSimpleValue()`, `getValueColor()`

This modular approach:
- Reduces code duplication
- Makes testing easier
- Improves maintainability
- Allows reuse of type selection logic

## Empty State Handling

All metadata components gracefully handle empty/null/undefined values:

### MetadataViewMode (Empty)
Shows a dashed box with:
- "No additional information yet"
- "Add Field" button

### Empty Objects/Arrays (Nested)
- Shows "Empty object/array" message
- "Add Field/Item" button to add first nested field
- Automatically expands parent when adding

### MetadataComparisonView (Empty)
- Both empty: "No metadata in either version"
- No changes: "No changes"

## Null Safety

All components convert `null` or `undefined` to `{}`:
```tsx
const safeValue = value || {};
```

This means you can safely pass:
- `null`
- `undefined`
- `{}`
- `{ key: "value" }`

All will work correctly without errors.

## Performance

- Lazy-loaded with React.Suspense
- Only renders when field type is 'metadata'
- Efficient re-renders with proper memoization
- Modular components reduce bundle size

