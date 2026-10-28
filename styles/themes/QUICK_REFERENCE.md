# Theme System Quick Reference

## Adding a New Theme (3 Steps)

### 1. Create Palette (`palettes.ts`)

One main colour, greys and status colours; no `secondary`. `contrastText` must reach 4.5:1 on `main` (use a dark ink on light or bright colours).

```typescript
export const myThemePalette: ThemePalette = {
  primary: { main: "#color", light: "#light", dark: "#dark", contrastText: "#fff" },
  background: { default: "#bg", paper: "#paper", alternate: "#alt" },
  text: { primary: "#text", secondary: "#secondary" },
  success: { main: "#059669", light: "#10b981", dark: "#047857", contrastText: "#fff" },
  warning: { main: "#d97706", light: "#f59e0b", dark: "#b45309", contrastText: "#fff" },
  error: { main: "#dc2626", light: "#ef4444", dark: "#b91c1c", contrastText: "#fff" },
  info: { main: "#2563eb", light: "#3b82f6", dark: "#1d4ed8", contrastText: "#fff" },
};
```

### 2. Register Theme (`registry.ts`)
```typescript
{
  id: "mytheme",
  metadata: {
    name: "My Theme",
    description: "Short description",
    mode: "light", // or "dark"
    category: "light", // or "dark"
    icon: "IconName", // MUI icon
  },
  palette: myThemePalette,
}
```

### 3. Add Icon (Optional)
```typescript
// In ThemeSelector.tsx and AppearanceSettings.tsx
import { IconName } from "@mui/icons-material";

const iconMap: Record<string, React.ReactElement> = {
  IconName: <IconName fontSize="small" />,
};
```

## Common Operations

### Get Current Theme
```typescript
const { theme } = useUiStore();
```

### Set Theme
```typescript
const { setTheme } = useUiStore();
setTheme("ocean");
```

### Get Theme Metadata
```typescript
import { getThemeMetadata } from "@/styles/theme";
const metadata = getThemeMetadata("ocean");
```

### Get All Themes
```typescript
import { getAllThemeIds, themeRegistry } from "@/styles/theme";
const ids = getAllThemeIds();
const configs = themeRegistry;
```

### Get Themes by Category
```typescript
import { getThemesByCategory } from "@/styles/theme";
const lightThemes = getThemesByCategory("light");
const darkThemes = getThemesByCategory("dark");
```

### Validate Theme ID
```typescript
import { isValidThemeId } from "@/styles/theme";
if (isValidThemeId(userInput)) {
  setTheme(userInput);
}
```

### Get Theme Config
```typescript
import { getThemeConfig } from "@/styles/theme";
const config = getThemeConfig("ocean");
const primaryColor = config?.palette.primary.main;
```

## File Locations

```
frontend/styles/
├── theme.ts                    # Main theme file (public API)
└── themes/
    ├── types.ts                # Type definitions
    ├── palettes.ts             # Color palettes
    ├── registry.ts             # Theme registry
    ├── index.ts                # Exports
    ├── README.md               # Full documentation
    ├── ARCHITECTURE.md         # System architecture
    ├── CHANGELOG.md            # Version history
    ├── QUICK_REFERENCE.md      # This file
    └── EXAMPLE_NEW_THEME.md    # Example walkthrough
```

## Available Themes

| ID | Name | Mode | Description |
|----|------|------|-------------|
| `light` | Light | Light | Clean and minimal |
| `dark` | Dark | Dark | Easy on the eyes |
| `ocean` | Ocean | Light | Cool and professional |
| `forest` | Forest | Light | Natural and calm |
| `sunset` | Sunset | Dark | Warm and vibrant |
| `midnight` | Midnight | Dark | Deep and focused |

## Component Usage

### ThemeSelector
```tsx
import ThemeSelector from "@/components/common/ThemeSelector";
<ThemeSelector sx={{ minWidth: 36 }} />
```

### AppearanceSettings
```tsx
import AppearanceSettings from "@/components/dashboard/settings/AppearanceSettings";
<AppearanceSettings />
```

## Type Definitions

```typescript
type ThemeVariant = string;

interface ThemePalette {
  primary: ColorShade;
  background: BackgroundColors;
  text: TextColors;
  success: ColorShade;
  warning: ColorShade;
  error: ColorShade;
  info: ColorShade;
}

interface ThemeMetadata {
  name: string;
  description: string;
  mode: "light" | "dark";
  category?: "light" | "dark";
  icon?: string;
}

interface ThemeConfig {
  id: ThemeVariant;
  metadata: ThemeMetadata;
  palette: ThemePalette;
}
```

## Registry Functions

| Function | Returns | Description |
|----------|---------|-------------|
| `getAllThemeIds()` | `string[]` | All theme IDs |
| `getThemeConfig(id)` | `ThemeConfig \| undefined` | Full theme config |
| `getThemesByCategory(cat)` | `ThemeConfig[]` | Themes by category |
| `getThemeMetadata(id)` | `ThemeMetadata \| undefined` | Theme metadata |
| `getThemePalette(id)` | `ThemePalette \| undefined` | Theme palette |
| `isValidThemeId(id)` | `boolean` | Validate theme ID |
| `getDefaultTheme()` | `ThemeConfig` | Default theme |

## Migration from v1

### Component
```typescript
// Old
import ThemeToggleButton from "@/components/common/ThemeToggleButton";

// New
import ThemeSelector from "@/components/common/ThemeSelector";
```

### API
```typescript
// Old (deprecated)
import { themeMetadata } from "@/styles/theme";
const name = themeMetadata["ocean"].name;

// New (recommended)
import { getThemeMetadata } from "@/styles/theme";
const name = getThemeMetadata("ocean")?.name;
```

## Tips

1. **Use semantic colors**: `theme.palette.primary.main` not `"#f59e0b"`
2. **Use the tint for soft states**: `primary.soft` (fill) and `primary.line` (border) for selected states, soft buttons, the active nav item and chips, with `text.primary` on top
3. **Check contrast**: `npm test -- themeContrast` checks button text and both text greys in every theme
4. **Keep descriptions short**: 2-4 words max
5. **Use MUI icons**: Stick to Material-UI icons for consistency

## Common Patterns

### Theme-Aware Component
```typescript
import { useTheme } from "@mui/material/styles";

const MyComponent = () => {
  const theme = useTheme();
  return (
    <Box sx={{ bgcolor: theme.palette.primary.main }}>
      Content
    </Box>
  );
};
```

### Conditional Styling
```typescript
const MyComponent = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === "dark";
  
  return (
    <Box sx={{ 
      boxShadow: isDark ? "0 2px 8px rgba(0,0,0,0.3)" : "0 1px 3px rgba(0,0,0,0.1)"
    }}>
      Content
    </Box>
  );
};
```

### Dynamic Theme Selection
```typescript
const ThemeButton = ({ themeId }: { themeId: string }) => {
  const { setTheme } = useUiStore();
  const metadata = getThemeMetadata(themeId);
  
  return (
    <Button onClick={() => setTheme(themeId)}>
      {metadata?.name}
    </Button>
  );
};
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Theme not appearing | Check `themeRegistry` in `registry.ts` |
| Colors wrong | Verify palette structure matches `ThemePalette` |
| TypeScript errors | Ensure all imports are correct |
| Icon not showing | Add icon to `iconMap` in components |
| Theme not persisting | Check localStorage and Zustand persist config |

## Resources

- Full docs: `styles/themes/README.md`
- Architecture: `styles/themes/ARCHITECTURE.md`
- Example: `styles/themes/EXAMPLE_NEW_THEME.md`
- Changelog: `styles/themes/CHANGELOG.md`
- User guide: `styles/THEME_GUIDE.md`
