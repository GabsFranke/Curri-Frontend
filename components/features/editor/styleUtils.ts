import { useCallback, useRef, useEffect } from "react";
import { IStyleVariables } from "@/types/style.types";

/**
 * Utility hook for debounced style changes to prevent excessive API calls
 */
export const useDebouncedStyleChange = (
  callback: (styles: Partial<IStyleVariables>) => void,
  delay: number = 300
) => {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  const debouncedCallback = useCallback(
    (styles: Partial<IStyleVariables>) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        callback(styles);
      }, delay);
    },
    [callback, delay]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  return debouncedCallback;
};

/**
 * Predefined style presets for quick application
 */
export const STYLE_PRESETS: Record<
  string,
  { name: string; description: string; styles: IStyleVariables }
> = {
  modern_professional: {
    name: "Modern Professional",
    description: "Clean, modern design perfect for corporate environments",
    styles: {
      typography: {
        fontFamily: "Inter, system-ui, -apple-system, sans-serif",
        fontSize: {
          base: "11pt",
          heading1: "18pt",
          heading2: "14pt",
          heading3: "12pt",
          small: "9pt",
        },
        fontWeight: {
          normal: "400",
          bold: "600",
          light: "300",
        },
        lineHeight: "1.5",
        letterSpacing: "0",
      },
      colors: {
        primary: "#2563eb",
        secondary: "#64748b",
        accent: "#0ea5e9",
        text: {
          primary: "#0f172a",
          secondary: "#475569",
          disabled: "#94a3b8",
        },
        background: {
          primary: "#ffffff",
          secondary: "#f8fafc",
          paper: "#ffffff",
        },
        border: "#e2e8f0",
      },
      layout: {
        margin: {
          page: "2cm",
          section: "1rem",
          element: "0.5rem",
        },
        padding: {
          page: "0",
          section: "0.75rem",
          element: "0.25rem",
        },
        spacing: {
          xs: "0.25rem",
          sm: "0.5rem",
          md: "1rem",
          lg: "1.5rem",
          xl: "3rem",
        },
        borderRadius: "0.25rem",
        borderWidth: "1px",
      },
      breakpoints: {
        mobile: "320px",
        tablet: "768px",
        desktop: "1024px",
      },
    },
  },
  creative_designer: {
    name: "Creative Designer",
    description: "Bold, expressive design for creative professionals",
    styles: {
      typography: {
        fontFamily: "Montserrat, sans-serif",
        fontSize: {
          base: "11pt",
          heading1: "22pt",
          heading2: "16pt",
          heading3: "13pt",
          small: "9pt",
        },
        fontWeight: {
          normal: "400",
          bold: "700",
          light: "300",
        },
        lineHeight: "1.6",
        letterSpacing: "0.025em",
      },
      colors: {
        primary: "#7c3aed",
        secondary: "#f59e0b",
        accent: "#ec4899",
        text: {
          primary: "#1f2937",
          secondary: "#6b7280",
          disabled: "#9ca3af",
        },
        background: {
          primary: "#ffffff",
          secondary: "#faf5ff",
          paper: "#ffffff",
        },
        border: "#d1d5db",
      },
      layout: {
        margin: {
          page: "2.5cm",
          section: "1.5rem",
          element: "0.75rem",
        },
        padding: {
          page: "0",
          section: "1rem",
          element: "0.5rem",
        },
        spacing: {
          xs: "0.5rem",
          sm: "0.75rem",
          md: "1.25rem",
          lg: "2rem",
          xl: "3.5rem",
        },
        borderRadius: "0.5rem",
        borderWidth: "2px",
      },
      breakpoints: {
        mobile: "320px",
        tablet: "768px",
        desktop: "1024px",
      },
    },
  },
  classic_traditional: {
    name: "Classic Traditional",
    description: "Timeless, elegant design suitable for formal industries",
    styles: {
      typography: {
        fontFamily: "Georgia, serif",
        fontSize: {
          base: "12pt",
          heading1: "18pt",
          heading2: "15pt",
          heading3: "13pt",
          small: "10pt",
        },
        fontWeight: {
          normal: "400",
          bold: "600",
          light: "300",
        },
        lineHeight: "1.4",
        letterSpacing: "0",
      },
      colors: {
        primary: "#1f2937",
        secondary: "#6b7280",
        accent: "#b91c1c",
        text: {
          primary: "#111827",
          secondary: "#4b5563",
          disabled: "#9ca3af",
        },
        background: {
          primary: "#ffffff",
          secondary: "#f9fafb",
          paper: "#ffffff",
        },
        border: "#d1d5db",
      },
      layout: {
        margin: {
          page: "2cm",
          section: "1rem",
          element: "0.5rem",
        },
        padding: {
          page: "0",
          section: "0.5rem",
          element: "0.25rem",
        },
        spacing: {
          xs: "0.25rem",
          sm: "0.5rem",
          md: "1rem",
          lg: "1.5rem",
          xl: "2.5rem",
        },
        borderRadius: "0.125rem",
        borderWidth: "1px",
      },
      breakpoints: {
        mobile: "320px",
        tablet: "768px",
        desktop: "1024px",
      },
    },
  },
  minimal_clean: {
    name: "Minimal Clean",
    description: "Ultra-clean, minimalist approach for maximum readability",
    styles: {
      typography: {
        fontFamily: "Source Sans Pro, sans-serif",
        fontSize: {
          base: "11pt",
          heading1: "16pt",
          heading2: "13pt",
          heading3: "12pt",
          small: "9pt",
        },
        fontWeight: {
          normal: "400",
          bold: "600",
          light: "300",
        },
        lineHeight: "1.5",
        letterSpacing: "0",
      },
      colors: {
        primary: "#000000",
        secondary: "#666666",
        accent: "#333333",
        text: {
          primary: "#000000",
          secondary: "#666666",
          disabled: "#cccccc",
        },
        background: {
          primary: "#ffffff",
          secondary: "#ffffff",
          paper: "#ffffff",
        },
        border: "#e5e5e5",
      },
      layout: {
        margin: {
          page: "2cm",
          section: "1rem",
          element: "0.5rem",
        },
        padding: {
          page: "0",
          section: "0.5rem",
          element: "0.25rem",
        },
        spacing: {
          xs: "0.25rem",
          sm: "0.5rem",
          md: "1rem",
          lg: "1.5rem",
          xl: "2.5rem",
        },
        borderRadius: "0",
        borderWidth: "0",
      },
      breakpoints: {
        mobile: "320px",
        tablet: "768px",
        desktop: "1024px",
      },
    },
  },
};

/**
 * Style validation utilities
 */
export const validateStyleValue = (
  value: string,
  type: "color" | "size" | "weight"
): { isValid: boolean; error?: string } => {
  switch (type) {
    case "color":
      // Basic hex color validation
      if (!/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/.test(value)) {
        return {
          isValid: false,
          error: "Invalid color format. Use hex format (e.g., #FF0000)",
        };
      }
      break;

    case "size":
      // CSS size validation (supports px, pt, em, rem, %)
      if (!/^\d+(\.\d+)?(px|pt|em|rem|%|cm|mm|in)$/.test(value)) {
        return {
          isValid: false,
          error: "Invalid size format. Use CSS units (e.g., 12pt, 16px, 1rem)",
        };
      }
      break;

    case "weight":
      // Font weight validation
      if (
        !/^(100|200|300|400|500|600|700|800|900|normal|bold|bolder|lighter)$/.test(
          value
        )
      ) {
        return {
          isValid: false,
          error: "Invalid font weight. Use numeric (100-900) or keyword values",
        };
      }
      break;
  }

  return { isValid: true };
};

/**
 * Merge partial style updates with existing styles
 */
export const mergeStyleUpdates = (
  currentStyles: IStyleVariables,
  updates: Partial<IStyleVariables>
): IStyleVariables => {
  const merged: IStyleVariables = { ...currentStyles };

  // Handle typography updates
  if (updates.typography) {
    merged.typography = {
      ...merged.typography,
      ...updates.typography,
      // Handle nested objects
      fontSize: {
        ...merged.typography.fontSize,
        ...(updates.typography.fontSize || {}),
      },
      fontWeight: {
        ...merged.typography.fontWeight,
        ...(updates.typography.fontWeight || {}),
      },
    };
  }

  // Handle color updates
  if (updates.colors) {
    merged.colors = {
      ...merged.colors,
      ...updates.colors,
      // Handle nested color objects
      text: {
        ...merged.colors.text,
        ...(updates.colors.text || {}),
      },
      background: {
        ...merged.colors.background,
        ...(updates.colors.background || {}),
      },
    };
  }

  // Handle layout updates
  if (updates.layout) {
    merged.layout = {
      ...merged.layout,
      ...updates.layout,
      // Handle nested layout objects
      margin: {
        ...merged.layout.margin,
        ...(updates.layout.margin || {}),
      },
      padding: {
        ...merged.layout.padding,
        ...(updates.layout.padding || {}),
      },
      spacing: {
        ...merged.layout.spacing,
        ...(updates.layout.spacing || {}),
      },
    };
  }

  // Handle breakpoints updates
  if (updates.breakpoints) {
    merged.breakpoints = {
      ...merged.breakpoints,
      ...updates.breakpoints,
    };
  }

  return merged;
};

/**
 * Calculate contrast ratio between two colors
 */
export const calculateContrastRatio = (
  color1: string,
  color2: string
): number => {
  const getLuminance = (color: string): number => {
    // Convert hex to RGB
    const hex = color.replace("#", "");
    const r = parseInt(hex.substr(0, 2), 16) / 255;
    const g = parseInt(hex.substr(2, 2), 16) / 255;
    const b = parseInt(hex.substr(4, 2), 16) / 255;

    // Calculate relative luminance
    const toLinear = (c: number) =>
      c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);

    return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  };

  const l1 = getLuminance(color1);
  const l2 = getLuminance(color2);

  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);

  return (lighter + 0.05) / (darker + 0.05);
};

/**
 * Check if color combination meets accessibility standards
 */
export const checkAccessibility = (
  textColor: string,
  backgroundColor: string
): {
  ratio: number;
  aa: boolean;
  aaa: boolean;
  recommendation?: string;
} => {
  const ratio = calculateContrastRatio(textColor, backgroundColor);

  const aa = ratio >= 4.5;
  const aaa = ratio >= 7;

  let recommendation: string | undefined;
  if (!aa) {
    recommendation =
      "Consider using a darker text color or lighter background for better readability";
  } else if (!aaa) {
    recommendation =
      "Good contrast ratio. Consider minor adjustments for enhanced accessibility";
  }

  return { ratio, aa, aaa, recommendation };
};

/**
 * Generate CSS variables string from style variables
 */
export const generateCSSVariables = (styles: IStyleVariables): string => {
  const variables: string[] = [];

  // Typography variables
  variables.push(`--font-family: ${styles.typography.fontFamily};`);
  variables.push(`--font-size-base: ${styles.typography.fontSize.base};`);
  variables.push(
    `--font-size-heading1: ${styles.typography.fontSize.heading1};`
  );
  variables.push(
    `--font-size-heading2: ${styles.typography.fontSize.heading2};`
  );
  variables.push(
    `--font-size-heading3: ${styles.typography.fontSize.heading3};`
  );
  variables.push(`--font-size-small: ${styles.typography.fontSize.small};`);
  variables.push(
    `--font-weight-normal: ${styles.typography.fontWeight.normal};`
  );
  variables.push(`--font-weight-bold: ${styles.typography.fontWeight.bold};`);
  variables.push(`--font-weight-light: ${styles.typography.fontWeight.light};`);
  variables.push(`--line-height: ${styles.typography.lineHeight};`);
  variables.push(`--letter-spacing: ${styles.typography.letterSpacing};`);

  // Color variables
  variables.push(`--color-primary: ${styles.colors.primary};`);
  variables.push(`--color-secondary: ${styles.colors.secondary};`);
  variables.push(`--color-accent: ${styles.colors.accent};`);
  variables.push(`--color-text-primary: ${styles.colors.text.primary};`);
  variables.push(`--color-text-secondary: ${styles.colors.text.secondary};`);
  variables.push(`--color-text-disabled: ${styles.colors.text.disabled};`);
  variables.push(
    `--color-background-primary: ${styles.colors.background.primary};`
  );
  variables.push(
    `--color-background-secondary: ${styles.colors.background.secondary};`
  );
  variables.push(
    `--color-background-paper: ${styles.colors.background.paper};`
  );
  variables.push(`--color-border: ${styles.colors.border};`);

  // Layout variables
  variables.push(`--margin-page: ${styles.layout.margin.page};`);
  variables.push(`--margin-section: ${styles.layout.margin.section};`);
  variables.push(`--margin-element: ${styles.layout.margin.element};`);
  variables.push(`--padding-page: ${styles.layout.padding.page};`);
  variables.push(`--padding-section: ${styles.layout.padding.section};`);
  variables.push(`--padding-element: ${styles.layout.padding.element};`);
  variables.push(`--spacing-xs: ${styles.layout.spacing.xs};`);
  variables.push(`--spacing-sm: ${styles.layout.spacing.sm};`);
  variables.push(`--spacing-md: ${styles.layout.spacing.md};`);
  variables.push(`--spacing-lg: ${styles.layout.spacing.lg};`);
  variables.push(`--spacing-xl: ${styles.layout.spacing.xl};`);
  variables.push(`--border-radius: ${styles.layout.borderRadius};`);
  variables.push(`--border-width: ${styles.layout.borderWidth};`);

  // Breakpoint variables
  variables.push(`--breakpoint-mobile: ${styles.breakpoints.mobile};`);
  variables.push(`--breakpoint-tablet: ${styles.breakpoints.tablet};`);
  variables.push(`--breakpoint-desktop: ${styles.breakpoints.desktop};`);

  return `:root {\n  ${variables.join("\n  ")}\n}`;
};
