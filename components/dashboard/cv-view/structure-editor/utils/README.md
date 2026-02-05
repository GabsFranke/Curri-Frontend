# CV Structure Editor Utilities

This directory contains utility functions for parsing and manipulating CV structure data in the CV Profile Reference System.

## Files

### `parseSections.ts`

Core parsing logic for converting CV metadata into the format required by the CV Structure Editor.

#### Key Functions

##### `parseSectionsFromDocument(document: CvWithTemplate | null): SectionData[]`

Parses a CV document into an array of `SectionData` objects for display in the structure editor.

**Features:**
- Extracts sections from `profile_references`
- Applies visibility filters from `section_visibility`, `item_visibility`, and `field_visibility`
- Respects custom ordering from `section_order`
- Identifies items with content overrides
- Includes override metadata (created_by, created_at, agent_type)
- Handles both array sections (experience, education) and single-item sections (about_me, summary)

**Example:**
```typescript
const sections = parseSectionsFromDocument(cvDocument);
// Returns:
// [
//   {
//     sectionType: "experience",
//     visible: true,
//     items: [
//       {
//         canonical_id: "exp_001",
//         visible: true,
//         hasOverride: true,
//         overrideMetadata: { created_by: "agent", created_at: "..." },
//         data: {},
//         fields: [
//           { name: "job_title", visible: true, value: null },
//           { name: "company_name", visible: true, value: null },
//           { name: "end_date", visible: false, value: null }
//         ]
//       }
//     ]
//   }
// ]
```

##### `extractCanonicalIdFromElementId(elementId: string, document: CvWithTemplate | null)`

Extracts the canonical ID, field name, and section type from an element ID used in inline editing.

**Element ID Formats:**
- Array sections: `"experience.0.description"` → canonical_id from `profile_references.experience[0]`
- Single-item sections: `"about_me.description"` → canonical_id from `profile_references.about_me`
- Nested fields: `"experience.0.metadata.custom_field"` → handles nested field paths

**Returns:**
```typescript
{
  canonicalId: string | null,
  fieldName: string | null,
  sectionType: string | null
}
```

**Example:**
```typescript
const result = extractCanonicalIdFromElementId("experience.0.description", cvDocument);
// Returns: { canonicalId: "exp_001", fieldName: "description", sectionType: "experience" }
```

## Field Definitions

The `SECTION_FIELD_DEFINITIONS` constant maps section types to their field names for visibility control:

```typescript
{
  experience: ["job_title", "company_name", "location", "start_date", "end_date", "description", "highlights", "metadata"],
  education: ["institution_name", "degree_name", "field_of_study", "start_date", "end_date", "grade", "description", "highlights", "metadata"],
  skills: ["skill_name", "category", "proficiency"],
  // ... etc
}
```

## Usage in Components

### CV Structure Editor Wrapper

```typescript
import { parseSectionsFromDocument } from "./utils/parseSections";

const sections = useMemo((): SectionData[] => {
  return parseSectionsFromDocument(document);
}, [document]);
```

### Inline Edit System

```typescript
import { extractCanonicalIdFromElementId } from "./utils/parseSections";

const { canonicalId, fieldName, sectionType } = extractCanonicalIdFromElementId(
  elementId,
  document
);

if (canonicalId && fieldName) {
  // Create override via API
  await apiClient.updateCvOverrides(cvId, canonicalId, {
    [fieldName]: newContent
  });
}
```

## Testing

Comprehensive test suite in `__tests__/parseSections.test.ts` with 95.81% code coverage.

Run tests:
```bash
npm test parseSections.test
```

## Type Safety

All functions use strict TypeScript types from:
- `frontend/types/profile-reference.types.ts` - Profile reference system types
- `frontend/components/dashboard/cv-view/types/cv.types.ts` - CV metadata types
- `./SectionList.tsx` - UI component types

## Performance Considerations

- `parseSectionsFromDocument` is memoized in the wrapper component to avoid unnecessary re-parsing
- Field definitions are pre-defined constants to avoid runtime lookups
- Array operations use efficient map/filter/sort patterns
