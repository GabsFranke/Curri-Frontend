# Theme System

A scalable, registry-based theme system for the Curri application.

## Architecture

The theme system is organized into separate concerns:

```
styles/themes/
├── types.ts          # TypeScript type definitions
├── palettes.ts       # Color palette definitions
├── registry.ts       # Theme registry and utilities
├── index.ts          # Public exports
└── README.md         # This file
```

## Adding a New Theme

Adding a new theme is simple and requires no changes to core application code:

### 1. Define the Palette

In `palettes.ts`, create a new palette. A theme is one main colour (`primary`), greys, and status colours. There is no `secondary`: the theme derives a tint of `primary` for you (see [The primary tint](#the-primary-tint)).

```typescript
export const myThemePalette: ThemePalette = {
  primary: {
    main: "#your-color",
    light: "#lighter-shade",
    dark: "#darker-shade",
    contrastText: "#ffffff", // at least 4.5:1 on main; use a dark ink on light or bright colours
  },
  background: {
    default: "#background-color",
    paper: "#card-background",
    alternate: "#alternate-background",
  },
  text: {
    primary: "#primary-text",
    secondary: "#secondary-text",
  },
  // ... success, warning, error, info
};
```

### 2. Register the Theme

In `registry.ts`, add your theme to the `themeRegistry` array:

```typescript
{
  id: "mytheme",                    // Unique identifier
  metadata: {
    name: "My Theme",               // Display name
    description: "A cool theme",    // Short description
    mode: "light",                  // "light" or "dark"
    category: "light",              // "light" or "dark" (for grouping)
    icon: "YourIcon",               // MUI icon name (optional)
  },
  palette: myThemePalette,
}
```

### 3. Add Icon (Optional)

If using a custom icon, add it to the icon map in:
- `components/common/ThemeSelector.tsx`
- `components/dashboard/settings/AppearanceSettings.tsx`

```typescript
const iconMap: Record<string, React.ReactElement> = {
  // ... existing icons
  YourIcon: <YourIcon fontSize="small" />,
};
```

That's it! Your theme will automatically appear in the theme selector and settings.

## Usage

### In Components

```typescript
import { useUiStore } from "@/store/uiStore";
import { getThemeMetadata } from "@/styles/theme";

const MyComponent = () => {
  const { theme, setTheme } = useUiStore();
  const metadata = getThemeMetadata(theme);
  
  return (
    <div>
      Current theme: {metadata?.name}
      <button onClick={() => setTheme("ocean")}>
        Switch to Ocean
      </button>
    </div>
  );
};
```

### Registry Utilities

```typescript
import {
  themeRegistry,
  getAllThemeIds,
  getThemeConfig,
  getThemesByCategory,
  getThemeMetadata,
  getThemePalette,
  isValidThemeId,
  getDefaultTheme,
} from "@/styles/theme";

// Get all theme IDs
const ids = getAllThemeIds(); // ["light", "dark", "ocean", ...]

// Get specific theme config
const config = getThemeConfig("ocean");

// Get themes by category
const lightThemes = getThemesByCategory("light");
const darkThemes = getThemesByCategory("dark");

// Get just metadata or palette
const metadata = getThemeMetadata("ocean");
const palette = getThemePalette("ocean");

// Validate theme ID
if (isValidThemeId(userInput)) {
  setTheme(userInput);
}

// Get default theme
const defaultTheme = getDefaultTheme();
```

## Type Definitions

### ThemeVariant
```typescript
type ThemeVariant = string;
```
A string identifier for a theme (e.g., "light", "dark", "ocean").

### ThemePalette
```typescript
interface ThemePalette {
  primary: ColorShade;
  background: BackgroundColors;
  text: TextColors;
  success: ColorShade;
  warning: ColorShade;
  error: ColorShade;
  info: ColorShade;
}
```

### ThemeMetadata
```typescript
interface ThemeMetadata {
  name: string;           // Display name
  description: string;    // Short description
  mode: PaletteMode;      // "light" | "dark"
  category?: "light" | "dark";
  icon?: string;          // MUI icon name
}
```

### ThemeConfig
```typescript
interface ThemeConfig {
  id: ThemeVariant;
  metadata: ThemeMetadata;
  palette: ThemePalette;
}
```

### The primary tint

`createAppTheme` adds two translucent colours to `primary` (and to each status colour), computed by `getTint` in `tint.ts` and typed in `styles/mui.d.ts`:

| Key | Use | Dark mode | Light mode |
|-----|-----|-----------|------------|
| `palette.primary.soft` | selected states, soft buttons, the active nav item, chips | `main` at 14% | `main` at 16% |
| `palette.primary.line` | the border that goes with `soft` | `main` at 50% | `dark` at 55% |

Put `text.primary` on `soft`, not `primary.main`: the main colour on its own tint is too faint to read in light themes.

## Best Practices

### Color Selection

1. **Contrast**: `styles/__tests__/themeContrast.test.ts` checks every theme in the registry: `primary.contrastText` on `primary.main`, and `text.primary` and `text.secondary` on `background.default` and `background.paper`, all at 4.5:1 or more
2. **Accessibility**: Follow WCAG guidelines (4.5:1 for normal text, 3:1 for large text)
3. **Consistency**: Use semantic colors (success, warning, error, info) consistently
4. **Harmony**: Choose colors that work well together

### Naming Conventions

- **IDs**: Use lowercase, descriptive names (e.g., "ocean", "forest", "midnight")
- **Names**: Use title case for display names (e.g., "Ocean Blue", "Forest Green")
- **Descriptions**: Keep descriptions short and descriptive (e.g., "Cool and professional")

### Testing

Test your theme with:
- Different screen sizes (mobile, tablet, desktop)
- Various UI components (buttons, cards, forms, etc.)
- Light and dark mode contexts
- Accessibility tools (contrast checkers, screen readers)

## Migration from Old System

The old hardcoded theme system is deprecated but still supported for backward compatibility. To migrate:

1. **Old way** (deprecated):
```typescript
import { themeMetadata } from "@/styles/theme";
const name = themeMetadata["ocean"].name; // ❌ Don't use
```

2. **New way** (recommended):
```typescript
import { getThemeMetadata } from "@/styles/theme";
const metadata = getThemeMetadata("ocean");
const name = metadata?.name; // ✅ Use this
```

## Examples

### Creating a Custom Theme

```typescript
// 1. In palettes.ts
export const cyberpunkPalette: ThemePalette = {
  primary: {
    main: "#ff00ff",
    light: "#ff66ff",
    dark: "#cc00cc",
    contrastText: "#000000",
  },
  background: {
    default: "#0a0a0a",
    paper: "#1a1a1a",
    alternate: "#2a2a2a",
  },
  text: {
    primary: "#ffffff",
    secondary: "#cccccc",
  },
  // ... other colors
};

// 2. In registry.ts
{
  id: "cyberpunk",
  metadata: {
    name: "Cyberpunk",
    description: "Neon and electric",
    mode: "dark",
    category: "dark",
    icon: "ElectricBolt",
  },
  palette: cyberpunkPalette,
}
```

### Dynamic Theme Switching

```typescript
import { useUiStore } from "@/store/uiStore";
import { getThemesByCategory } from "@/styles/theme";

const ThemeSwitcher = () => {
  const { theme, setTheme } = useUiStore();
  const darkThemes = getThemesByCategory("dark");
  
  const switchToRandomDarkTheme = () => {
    const randomTheme = darkThemes[
      Math.floor(Math.random() * darkThemes.length)
    ];
    setTheme(randomTheme.id);
  };
  
  return (
    <button onClick={switchToRandomDarkTheme}>
      Random Dark Theme
    </button>
  );
};
```

## Troubleshooting

### Theme not appearing in selector
- Check that the theme is added to `themeRegistry` in `registry.ts`
- Verify the theme ID is unique
- Ensure the palette is properly exported from `palettes.ts`

### Colors not applying correctly
- Check that all required palette properties are defined
- Verify color values are valid CSS colors
- Ensure `mode` matches the theme's light/dark nature

### TypeScript errors
- Make sure your palette matches the `ThemePalette` interface
- Check that all required fields are present
- Verify imports are correct
