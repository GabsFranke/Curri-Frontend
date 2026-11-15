# Centralized Theme System

This directory contains the centralized theme system for the TalentCV application. The theme system provides consistent styling patterns, colors, and utilities to maintain design consistency across the entire application.

## Files Overview

### `theme.ts`
The main theme file containing:
- **Modern Color Palettes**: Professional light and dark mode color schemes
- **Typography**: Geist for body text, Bricolage Grotesque for h1 to h3, Geist Mono for numbers (loaded by next/font in `styles/fonts.ts`)
- **Comprehensive Component Overrides**: 30+ MUI component families with consistent styling
- **Common Styles**: Reusable styling patterns and utilities
- **Theme Helper Functions**: Utilities for theme-aware styling

#### Complete Component Coverage
The theme includes style overrides for:
- **Core Components**: AppBar, Button, Card, Chip, LinearProgress, Tab, TextField
- **Form Components**: Checkbox, Radio, Switch, Select, Autocomplete, Slider, Rating
- **Navigation**: Drawer, List, ListItem, Breadcrumbs, Stepper, Pagination
- **Data Display**: Table, Badge, Tooltip, Paper, Alert, Skeleton
- **Feedback**: Dialog, Menu, Snackbar, CircularProgress, Backdrop
- **Layout**: Accordion, Divider, Fab, ToggleButton
- **Advanced**: DataGrid (MUI X) with comprehensive styling

### `themeUtils.ts`
Utility functions and constants for easier theme usage:
- **Shadow Patterns**: Consistent shadows for different component types
- **Border Radius**: Standardized border radius values
- **Font Weights**: Common font weight constants
- **Transitions**: Consistent animation patterns
- **Color Utilities**: Functions to work with colors and opacity

### `MIGRATION_GUIDE.md`
Comprehensive guide for migrating existing components to the centralized theme system:
- **Step-by-step Migration Process**: Systematic approach to component migration
- **Before/After Examples**: Real-world migration examples with code comparisons
- **Common Patterns**: Solutions for typical migration scenarios
- **Testing Guidelines**: How to verify successful migrations
- **Troubleshooting**: Common issues and their solutions

## Usage Guide

### Basic Theme Usage

```tsx
import { useTheme } from "@mui/material/styles";
import { commonStyles } from "@/styles/theme";

const MyComponent = () => {
  const theme = useTheme();
  
  return (
    <Box
      sx={{
        // Use theme colors
        backgroundColor: "primary.main",
        color: "text.primary",
        
        // Use common styles
        borderRadius: commonStyles.borderRadius.card,
        boxShadow: theme.palette.mode === "light" 
          ? commonStyles.shadows.card.light 
          : commonStyles.shadows.card.dark,
        
        // Use transitions
        transition: commonStyles.transitions.default,
      }}
    >
      Content
    </Box>
  );
};
```

### Using Theme Utilities

```tsx
import { useTheme } from "@mui/material/styles";
import themeUtils, { stylePatterns, shadows } from "@/styles/themeUtils";

const MyCard = () => {
  const theme = useTheme();
  
  return (
    <Card
      sx={{
        // Use predefined style patterns
        ...stylePatterns.card(theme),
        
        // Or use individual utilities
        boxShadow: shadows.card(theme),
        borderRadius: themeUtils.borderRadius.card,
        
        // Custom colors with opacity
        backgroundColor: themeUtils.getColorWithOpacity(theme, "primary.main", 0.1),
      }}
    >
      Card Content
    </Card>
  );
};
```

### Common Patterns

#### Card with Hover Effects
```tsx
<Box
  sx={{
    ...stylePatterns.card(theme),
    "&:hover": {
      transform: "translateY(-2px)",
      boxShadow: shadows.cardHover(theme),
    },
  }}
>
  Interactive Card
</Box>
```

#### Consistent Chip Styling
```tsx
<Chip
  sx={{
    ...stylePatterns.chip(theme),
    // Additional custom styling if needed
  }}
  label="Status"
/>
```

#### Highlighted Elements
```tsx
<Box sx={stylePatterns.highlighted(theme)}>
  Featured Content
</Box>
```

## Color System

### Modern Professional Color Palette
Each theme is one main colour, a tint of it, and greys; there is no `secondary`. The Curri light theme:
- **Primary**: Curri amber (`#f59e0b`) with dark text on it (`#1b1204`)
- **Tint**: `palette.primary.soft` (fill) and `palette.primary.line` (border), translucent amber for selected states, soft buttons, the active nav item and chips
- **Background**: Light grey (`#f4f5f7`)
- **Paper**: Pure white (`#ffffff`) - Cards and elevated surfaces
- **Text**: `#11161d` and `#535e6d`

### Design Philosophy
The theme has been modernized for a **clean, sleek, and professional** appearance:
- **Minimal backgrounds** instead of warm/colorful ones
- **High contrast text** for excellent readability
- **Subtle shadows** for depth without distraction
- **Neutrals and the primary tint** in place of a secondary colour
- **Typography** in Geist and Bricolage Grotesque

### Semantic Colors
- **Success**: Emerald green for completed states
- **Warning**: Amber for warnings and suggestions
- **Error**: Red for errors and destructive actions
- **Info**: Blue for informational content

### Using Colors with Opacity
```tsx
// Method 1: Using theme utilities
backgroundColor: themeUtils.getColorWithOpacity(theme, "primary.main", 0.1)

// Method 2: Using hex notation (for MUI sx prop)
backgroundColor: `${theme.palette.primary.main}1A` // 10% opacity

// Method 3: Using predefined opacity levels
backgroundColor: themeUtils.primaryWithOpacity(0.1)
```

## Typography System

### Modern Typography Stack
The theme uses a modern, professional typography system:
- **Body**: Geist (`theme.tokens.font.body`)
- **Display**: Bricolage Grotesque on h1 to h3 (`theme.tokens.font.display`)
- **Mono**: Geist Mono for numbers and costs (`theme.tokens.font.mono`)
- **Optimized Settings**: Enhanced line heights, letter spacing, and font weights

### Typography Features
- **Negative Letter Spacing**: Improved headline readability (-0.02em to -0.01em)
- **Optimized Line Heights**: Better text flow (1.2-1.6 depending on text type)
- **Professional Font Weights**: Semibold headings (600) for strong hierarchy
- **Responsive Font Sizes**: Automatic scaling with MUI's responsiveFontSizes

### Typography Usage
```tsx
// Use semantic typography variants
<Typography variant="h1">Main Heading</Typography>
<Typography variant="h2">Section Heading</Typography>
<Typography variant="body1">Main content text</Typography>
<Typography variant="body2">Secondary text</Typography>
<Typography variant="caption">Small details</Typography>

// Custom typography with theme values
<Typography sx={{
  fontFamily: theme.typography.fontFamily,
  fontSize: theme.typography.h4.fontSize,
  fontWeight: theme.typography.h4.fontWeight,
  lineHeight: theme.typography.h4.lineHeight,
}}>
  Custom styled text
</Typography>
```

## Shadow System

The theme provides consistent shadows for different component types:

```tsx
// Card shadows
boxShadow: shadows.card(theme)
boxShadow: shadows.cardHover(theme)

// Button shadows
boxShadow: shadows.button.primary(theme)
boxShadow: shadows.button.secondary

// Small elements
boxShadow: shadows.small

// Dropdowns and menus
boxShadow: shadows.dropdown
```

## Responsive Utilities

Use the responsive utilities for consistent breakpoint behavior:

```tsx
import { responsive } from "@/styles/themeUtils";

<Box
  sx={{
    // Responsive padding
    p: responsive.padding, // { xs: 1, md: 2 }
    
    // Responsive gaps
    gap: responsive.gap, // { xs: 1, sm: 1.5, md: 2 }
    
    // Responsive font sizes
    fontSize: responsive.fontSize.medium, // { xs: "0.875rem", sm: "1rem" }
  }}
>
  Responsive Content
</Box>
```

## Migration from Hardcoded Styles

When replacing hardcoded styles with theme references:

### Before ❌
```tsx
<Box
  sx={{
    backgroundColor: "#f0f0f0",
    boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
    borderRadius: "16px",
    color: "#333",
  }}
>
```

### After ✅
```tsx
<Box
  sx={{
    backgroundColor: "background.alternate",
    boxShadow: shadows.card(theme),
    borderRadius: commonStyles.borderRadius.card,
    color: "text.primary",
  }}
>
```

## Best Practices

1. **Always use theme colors** instead of hardcoded hex values
2. **Use semantic color names** (primary, success, etc.) when possible
3. **Leverage component style patterns** instead of writing custom styles repeatedly
4. **Use responsive utilities** for consistent breakpoint behavior
5. **Test both light and dark modes** when adding new components
6. **Use theme-aware functions** for dynamic styling based on theme mode

## Adding New Styles

To add new common styles or patterns:

1. **Add to `commonStyles`** in `theme.ts` for basic utilities
2. **Add to `stylePatterns`** in `themeUtils.ts` for complex component patterns
3. **Update this documentation** with usage examples
4. **Test in both light and dark modes**

## Component-Specific Guidelines

### Cards
- Use `stylePatterns.card(theme)` for standard card styling
- Add hover effects with `shadows.cardHover(theme)`
- Consistent border radius and theme-aware shadows

### Buttons
- Theme provides comprehensive button styling with gradients
- Use semantic color props (`color="primary"`, `color="error"`); there is no `secondary`
- Includes hover animations and elevation changes

### Text Fields
- Consistent border radius and focus states
- Primary color borders on focus and hover
- Smooth transitions for all state changes

### Icon Buttons
- Standardized padding for all sizes
- Hover effects with subtle scaling
- Consistent border radius

### Tooltips
- Theme-aware background colors
- Consistent typography and padding
- Maximum width for better readability

### Alerts
- Semantic color styling with transparency
- Subtle borders and consistent shadows
- Theme-aware background colors

### Dialogs & Modals
- Enhanced shadows with theme-aware colors
- Consistent title styling and spacing
- Improved content and action area layout

### Menus & Menu Items
- Smooth hover animations with slight translation
- Selected state highlighting
- Consistent border radius and spacing

### Accordions
- Clean design without default MUI styling artifacts
- Hover effects on summary sections
- Consistent border and spacing

### Tables
- Enhanced header styling with proper contrast
- Consistent cell padding and border colors
- Theme-aware background colors

### Forms
- Consistent label and helper text styling
- Proper spacing and color coordination
- Enhanced switch component design

### Chips
- Use `stylePatterns.chip(theme)` for consistent chip styling
- Height is standardized at `22px`
- Theme-aware color variations

### Interactive Elements
- Use `stylePatterns.interactive(theme)` for hoverable elements
- Includes subtle hover animations and color changes

### Skeletons
- Consistent border radius across all variants
- Theme-aware colors for light/dark modes

This centralized system ensures visual consistency, maintainability, and a cohesive user experience across the entire application.
