# CV Editor Store Architecture

This directory contains the CV Editor store implementation, which manages CV state, editing operations, and persistence.

## Save Pipeline Overview

The CV save pipeline handles different types of CV updates through appropriate API endpoints:

### Data Flow

1. **Template Application** (`CVTemplatesPanel` → `switchTemplate()`)
   - Updates `cv.template_id`, `cv.template`, and `cv.style_overrides`
   - Marks the CV as dirty (`isDirty = true`)
   - Triggers UI updates through style revision bumping

2. **Save Trigger** (`InlineEditor` Save button → `IframeRenderer.onSave`)
   - Calls `CVPreview.domainActions.onSave`
   - Executes `PersistenceSlice.saveCV` with callback

3. **Data Serialization** (`PersistenceSlice.saveCV`)
   - Ensures all critical fields are included:
     - `template_id` - The applied template ID
     - `style_overrides` - User customizations
     - `section_visibility` - Section display preferences

4. **API Calls** (`useCvData.updateCvData`)
   - **Customization changes**: Uses `updateCvCustomization` API for:
     - `template_id` changes
     - `style_overrides` changes  
     - `section_visibility` changes
     - Automatically updates CV status to `DRAFT` for PDF regeneration
   - **Metadata changes**: Uses `updateCvMetadata` API for:
     - `cv_name` changes
     - `is_favorite` changes
     - `preview_content` changes
     - `status` changes

5. **Cache Revalidation**
   - SWR cache is revalidated to fetch updated data from server
   - Ensures UI reflects persisted state

## Key Components

### Store Slices
- **ManagementSlice**: CV lifecycle and active ID management
- **CVStateSlice**: Core CV data operations including `switchTemplate`
- **PersistenceSlice**: Save/load operations
- **UISlice**: Global UI state management
- **HistorySlice**: Undo/redo functionality

### API Endpoints
- `PUT /api/v1/cvs/{id}/customization` - Template, styles, section visibility
- `PUT /api/v1/cvs/{id}` - General metadata (name, favorite, content)
- `PUT /api/v1/cvs/{id}/content` - Preview content updates

### State Fields Location
- `cv.template_id`: String - Current template ID
- `cv.template`: Object - Full template data with styles
- `cv.style_overrides`: Object - User customizations over template defaults
- `cv.section_visibility`: Object - Which sections to show/hide

## Best Practices

1. **Use appropriate API endpoints**: 
   - Template/style changes → `updateCvCustomization` + status update
   - General metadata → `updateCvMetadata`
   - Always include required fields in payloads

2. **Status management**: 
   - Customization changes automatically set status to `DRAFT`
   - This ensures PDF regeneration is available after template/style changes

3. **Error handling**: Both API calls can fail independently, ensure proper error handling and rollback

4. **Testing**: Verify that applied changes persist after save and cache revalidation

## Testing

Unit tests in `hooks/__tests__/useCvData.test.ts` verify:
- Correct API endpoint selection based on update type
- Proper payload structure for each API
- CV status updates for customization changes
- Error handling and rollback behavior
- Combined updates (both customization and metadata)
