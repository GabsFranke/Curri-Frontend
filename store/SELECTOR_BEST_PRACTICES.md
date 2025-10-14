# Zustand Store Selector Best Practices

This document outlines best practices for using Zustand store selectors to avoid infinite render loops and performance issues.

## The Problem

React's `useSyncExternalStore` (which Zustand uses internally) requires that selectors return stable references when the selected data hasn't changed. Creating new objects or arrays in selectors on every render causes infinite re-render loops and the console warning:

> "The result of getSnapshot should be cached to avoid an infinite loop"

## Anti-Patterns (DON'T DO THIS)

### ❌ Inline Object Selectors
```tsx
// BAD: Creates new object on every render
const { zoom, showToolbar } = useTemplatePreviewStore(state => ({
  zoom: state.zoom,
  showToolbar: state.showToolbar
}));

// BAD: useCallback with empty deps doesn't help
const { zoom, showToolbar } = useTemplatePreviewStore(
  useCallback(state => ({
    zoom: state.zoom,
    showToolbar: state.showToolbar
  }), []) // Empty deps still creates new object each time
);
```

### ❌ Inline Array Selectors
```tsx
// BAD: Creates new array on every render
const items = useStore(state => [state.item1, state.item2, state.item3]);
```

## Best Practices (DO THIS)

### ✅ Use Separate Selectors for Primitives
```tsx
// GOOD: Each selector returns a primitive value
const zoom = useTemplatePreviewStore(state => state.zoom);
const showToolbar = useTemplatePreviewStore(state => state.showToolbar);
```

### ✅ Use Pre-built Optimized Selectors
```tsx
// GOOD: Use selectors from the selectors.ts file
import { selectZoom, selectShowToolbar, selectUIState } from '@/store/templatePreview/selectors';

const zoom = useTemplatePreviewStore(selectZoom);
const showToolbar = useTemplatePreviewStore(selectShowToolbar);

// For multiple values, use the combined selector
const uiState = useTemplatePreviewStore(selectUIState);
```

### ✅ Memoize Complex Selectors
```tsx
// GOOD: Memoize complex selectors outside component
const selectComplexData = useMemo(() => (state: StoreType) => ({
  computed: state.a + state.b,
  filtered: state.items.filter(item => item.active)
}), []);

const data = useStore(selectComplexData);
```

## Store Architecture

### Selector Files
Each store should have a corresponding `selectors.ts` file with pre-built, optimized selectors:

```
store/
  templatePreview/
    ├── templatePreviewStore.ts
    ├── TemplatePreviewProvider.tsx
    └── selectors.ts  ← Pre-built selectors here
```

### Selector Naming Convention
- `select[PropertyName]`: Single primitive values
- `select[FeatureName]State`: Multiple related values
- `select[FeatureName]Actions`: Action functions

### Example Selector File Structure
```tsx
// selectors.ts
export const selectZoom = (state: Store) => state.zoom;
export const selectShowToolbar = (state: Store) => state.showToolbar;

export const selectUIState = (state: Store) => ({
  zoom: state.zoom,
  showToolbar: state.showToolbar,
});

export const selectZoomActions = (state: Store) => ({
  setZoom: state.setZoom,
  zoomIn: state.zoomIn,
  zoomOut: state.zoomOut,
});
```

## Debugging Infinite Loops

### Symptoms
1. Console error: "Maximum update depth exceeded"
2. Console warning: "The result of getSnapshot should be cached to avoid an infinite loop"
3. Browser freezes or becomes unresponsive
4. React DevTools shows continuous re-renders

### Quick Fix Checklist
1. ✅ Check for inline object/array selectors
2. ✅ Ensure selectors return the same reference for unchanged data
3. ✅ Use separate selectors for primitive values
4. ✅ Move complex selectors to the selectors.ts file
5. ✅ Add useMemo for component-specific computed values

### Example Fix
```tsx
// BEFORE (causes infinite loop)
const TemplatePreview = () => {
  const { zoom, showToolbar } = useTemplatePreviewStore(
    useCallback(state => ({
      zoom: state.zoom,
      showToolbar: state.showToolbar,
    }), [])
  );
  // ...
};

// AFTER (stable selectors)
const TemplatePreview = () => {
  const zoom = useTemplatePreviewStore(selectZoom);
  const showToolbar = useTemplatePreviewStore(selectShowToolbar);
  // ...
};
```

## Testing Selectors

### Unit Tests
```tsx
// Test that selectors return stable references
it('should return same reference for unchanged state', () => {
  const state1 = { zoom: 1, showToolbar: true, otherProp: 'a' };
  const state2 = { zoom: 1, showToolbar: true, otherProp: 'b' };
  
  const result1 = selectUIState(state1);
  const result2 = selectUIState(state2);
  
  // Should be different objects (otherProp changed)
  expect(result1).not.toBe(result2);
  // But should have same values
  expect(result1).toEqual(result2);
});
```

### Integration Tests
```tsx
// Test component doesn't re-render unnecessarily
it('should not re-render when unrelated state changes', () => {
  const renderSpy = jest.fn();
  const TestComponent = () => {
    renderSpy();
    const zoom = useTemplatePreviewStore(selectZoom);
    return <div>{zoom}</div>;
  };
  
  const { rerender } = render(<TestComponent />);
  expect(renderSpy).toHaveBeenCalledTimes(1);
  
  // Change unrelated state
  act(() => {
    store.getState().setShowToolbar(false);
  });
  
  // Should not re-render
  expect(renderSpy).toHaveBeenCalledTimes(1);
});
```

## Migration Guide

### Step 1: Identify Problem Components
Look for components with these patterns:
- Multiple store subscriptions with object selectors
- Console warnings about getSnapshot caching
- Infinite re-render errors

### Step 2: Extract Selectors
Move inline selectors to dedicated selector files:
```tsx
// Move from component
const selector = (state: Store) => ({ a: state.a, b: state.b });

// To selectors.ts
export const selectAB = (state: Store) => ({ a: state.a, b: state.b });
```

### Step 3: Use Separate Selectors
Replace object selectors with separate primitive selectors where possible:
```tsx
// From
const { a, b } = useStore(selectAB);

// To  
const a = useStore(state => state.a);
const b = useStore(state => state.b);
```

### Step 4: Test
Verify that:
- No console warnings appear
- Components don't re-render unnecessarily
- App performance improves

## Related Resources

- [Zustand Documentation](https://github.com/pmndrs/zustand)
- [React useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore)
- [Preventing infinite loops in React](https://beta.reactjs.org/learn/you-might-not-need-an-effect#chains-of-computations)
