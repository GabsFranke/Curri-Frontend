# CV Management Components

This directory contains components for the Advanced CV Management feature, which provides a comprehensive interface for organizing, tracking, and managing CVs and job applications.

## Overview

The CV Management feature transforms the CV list from a simple display into a powerful management interface with filtering, tagging, and application tracking capabilities using a master-detail layout.

## Component Structure

### Main Components

#### CVManagementView
Master-detail layout component for unified CV and application management.

**Features:**
- Responsive layout (40/60 desktop, 45/55 tablet, stacked mobile)
- Auto-selection of first CV on mount
- Integrated CV list and application management
- Side-by-side panels for efficient workflow

**Props:**
- None (uses store for state management)

**Requirements:** 10.1, 11.1, 12.1, 12.3

#### CVListMaster
Master panel component that displays a filterable, sortable list of CVs.

**Features:**
- Search CVs by name
- Filter by tags, status, and favorites
- Sort by various criteria (last modified, name, application count, created date)
- Display CV cards with thumbnails and metadata
- Quick actions (preview, download, favorite toggle)
- Optimistic updates for favorite toggle

**Props:**
- `selectedCvId`: Currently selected CV ID
- `onCvSelect`: Callback when a CV is selected

#### ApplicationDetail
Detail panel component for viewing and managing applications for a selected CV.

**Features:**
- Display CV information header
- List all applications for the selected CV
- Add new applications with inline form
- Edit existing applications
- Delete applications with confirmation
- Empty states for no CV selected and no applications

**Props:**
- `cvId`: ID of the CV to display applications for

### Sub-Components

#### CVCard
Individual CV card component displayed in the master list.

**Features:**
- Display CV thumbnail or icon
- Show CV name, version badge, tags
- Display application count and status
- Show last updated date
- Quick action buttons (preview, download, more menu)
- Favorite toggle with star icon

#### CVListFilters
Filter controls for the CV list.

**Features:**
- Search input with debounce (300ms)
- Tag multi-select dropdown
- Status multi-select dropdown
- Favorites toggle button
- Clear search button

#### CVListSort
Sort controls for the CV list.

**Features:**
- Sort dropdown (Last Modified, Name, Application Count, Created Date)
- Sort order toggle (Ascending/Descending)

#### CVListEmpty
Empty state component for when no CVs match the filters.

**Features:**
- Display appropriate message based on filter state
- Show "Create your first CV" message when no CVs exist
- Show "No CVs match your filters" when filters are active

#### ApplicationCard
Individual application card component displayed in the detail panel.

**Features:**
- Display company name and job title
- Show status and priority badges with color coding
- Display application date and follow-up date
- Show contact person and application URL
- Expandable/collapsible notes section
- Edit and Delete action buttons

#### ApplicationForm
Inline form component for creating and editing applications.

**Features:**
- Form fields for all application data
- Validation (required fields, URL format, date format)
- Cancel and Save buttons
- Pre-populate form with existing data when editing

### Custom Hooks
Located in `hooks/`:
- **useCVTags.ts** - Extracts unique tags from CV list for filter options
- **useCVFiltering.ts** - Handles client-side filtering and sorting logic

## Component Hierarchy

```
CVManagementView
├── CVListMaster (Master Panel - 40%)
│   ├── CVListFilters
│   │   ├── Search input (debounced)
│   │   ├── Tag multi-select
│   │   ├── Status multi-select
│   │   └── Favorites toggle
│   ├── CVListSort
│   │   ├── Sort field selector
│   │   └── Sort order toggle
│   └── CV List
│       ├── CVCard (repeated)
│       │   ├── Thumbnail
│       │   ├── Metadata (name, version, tags, status)
│       │   ├── Quick actions (preview, download, favorite)
│       │   └── More menu
│       └── CVListEmpty (when no results)
└── ApplicationDetail (Detail Panel - 60%)
    ├── CV Info Header
    │   ├── CV name and version
    │   ├── Tags
    │   └── Quick actions (Preview, Download, Edit Metadata)
    ├── Applications List
    │   ├── ApplicationCard (repeated)
    │   │   ├── Company and job title
    │   │   ├── Status and priority badges
    │   │   ├── Dates and contact info
    │   │   ├── Notes (expandable)
    │   │   └── Edit/Delete actions
    │   └── ApplicationForm (inline, when adding/editing)
    └── Empty States
        ├── No CV selected
        └── No applications
```

## State Management

### useCVManagementStore (Zustand)
Global state store for CV management view.

**State:**
- `selectedCvId`: Currently selected CV for detail view
- `filters`: Filter state (search query, tags, favorites, status)
- `sortBy`: Sort field
- `sortOrder`: Sort order (asc/desc)

**Actions:**
- `setSelectedCv`: Update selected CV
- `setSearchQuery`: Update search query
- `setTagFilter`: Update tag filter
- `setFavoriteFilter`: Update favorites filter
- `setStatusFilter`: Update status filter
- `setSorting`: Update sort configuration
- `clearFilters`: Reset all filters to default

**Persistence:**
State is persisted to localStorage for consistent user experience.

## Data Fetching

Uses SWR for data fetching with caching and revalidation:
- CV list: `/api/v1/cvs?page=1&limit=100`
- Applications: `/api/v1/cvs/:cvId/applications`
- CV details: `/api/v1/cvs/:cvId`

## Optimistic Updates

Optimistic updates are implemented for:
- Favorite toggle
- Application creation
- Application updates
- Application deletion

On error, the UI reverts to the previous state and displays an error message.

## Responsive Design

**Desktop (≥1200px):**
- Master-detail side-by-side (40/60 split)
- Both panels always visible

**Tablet (768px - 1199px):**
- Master-detail side-by-side (45/55 split)
- Slightly narrower panels

**Mobile (<768px):**
- Stack vertically
- CV list and applications in separate sections

## Usage

### Basic Usage

```tsx
import { CVManagementView } from '@/components/dashboard/cv-management';

function MyCVsView() {
  return <CVManagementView />;
}
```

### Using Individual Components

```tsx
import { CVListMaster, ApplicationDetail } from '@/components/dashboard/cv-management';
import { useCVManagementStore } from '@/store/cvManagementStore';

function CustomLayout() {
  const { selectedCvId, setSelectedCv } = useCVManagementStore();
  
  return (
    <div>
      <CVListMaster
        selectedCvId={selectedCvId}
        onCvSelect={setSelectedCv}
      />
      <ApplicationDetail cvId={selectedCvId} />
    </div>
  );
}
```

## Layout Structure

```
┌─────────────────────────────────────────────────────────────────────────────┐
│  My CVs & Applications                                      [+ New CV]       │
├──────────────────────────┬──────────────────────────────────────────────────┤
│  MASTER (40%)            │  DETAIL (60%)                                    │
│  CV List Panel           │  Application Detail Panel                        │
│                          │                                                  │
│  [Search CVs...]         │  Senior Developer CV v1.2                        │
│  [Tags ▼] [Status ▼] ★  │  [backend] [lead]                                │
│  ─────────────────────   │  [Preview CV] [Download] [Edit Metadata]         │
│  ┌────────────────────┐  │  ─────────────────────────────────────────────   │
│  │ [★] Senior Dev CV  │  │  Applications (3)                    [+ Add]     │
│  │ v1.2 • 3 apps      │  │  ─────────────────────────────────────────────   │
│  │ [backend] [lead]   │  │  ┌────────────────────────────────────────────┐ │
│  │ Updated: 10/20     │  │  │ 🏢 Acme Corp                               │ │
│  │ [👁] [⬇] [⋮]       │  │  │ Senior Developer                           │ │
│  └────────────────────┘  │  │ 🟢 Interview  🔴 High Priority             │ │
│         ↑ Selected       │  │ Applied: Oct 15  Follow-up: Oct 30        │ │
│  ┌────────────────────┐  │  │ 📧 Jane Smith  🔗 View Posting             │ │
│  │ [☆] Full Stack CV  │  │  │ Source: LinkedIn                           │ │
│  │ v2.0 • 1 app       │  │  │ Notes: Great culture fit...                │ │
│  │ Updated: 10/18     │  │  │                        [Edit] [Delete]     │ │
│  │ [👁] [⬇] [⋮]       │  │  └────────────────────────────────────────────┘ │
│  └────────────────────┘  │                                                  │
│                          │  [More applications...]                          │
└──────────────────────────┴──────────────────────────────────────────────────┘
```

## Testing

Test files are located in `__tests__/`:
- `CVManagementView.test.tsx` - Master-detail layout tests
- `CVListMaster.test.tsx` - Master panel tests
- `ApplicationDetail.test.tsx` - Detail panel tests

Run tests:
```bash
npm test -- cv-management
```

## Styling

All components use MUI's `sx` prop for styling with:
- Theme-aware colors and spacing
- Responsive design patterns
- Consistent with the app's design system
- Material Design principles

## Requirements

This feature implements requirements from the Advanced CV Management spec:
- Requirements 1-12 (see `.kiro/specs/advanced-cv-management/requirements.md`)
- Design document: `.kiro/specs/advanced-cv-management/design.md`
- Tasks: `.kiro/specs/advanced-cv-management/tasks.md`

## Future Enhancements

Potential improvements:
- Virtual scrolling for large CV lists
- Bulk actions (select multiple CVs)
- Advanced filters (date range, template type)
- Drag-and-drop reordering
- Export/import functionality
- Application analytics dashboard
- Calendar integration for follow-up dates
- Email notifications for follow-ups
