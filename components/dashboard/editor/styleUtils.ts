import { useCallback, useRef, useEffect } from "react";
import { StyleVariables } from "@/types/style.types";

/**
 * Utility hook for debounced style changes to prevent excessive API calls
 * Now supports both direct style updates and updater functions to prevent stale closures
 */
export const useDebouncedStyleChange = (
  callback: (styles: Partial<StyleVariables>) => void,
  delay: number = 300,
  currentStyles?: StyleVariables
) => {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const callbackRef = useRef(callback);
  const currentStylesRef = useRef(currentStyles);
  const pendingUpdatesRef = useRef<
    Array<{ path: string; value: string | number | boolean }>
  >([]);

  // Always keep the latest callback and styles without triggering re-renders
  callbackRef.current = callback;
  currentStylesRef.current = currentStyles;

  const debouncedCallback = useCallback(
    (styles: Partial<StyleVariables>) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        callbackRef.current(styles);
      }, delay);
    },
    [delay] // Removed callback dependency - PERFORMANCE BOOST!
  );

  // New method for path-based updates that prevents stale closures
  const debouncedPathUpdate = useCallback(
    (path: string, value: string | number | boolean) => {
      // Add to pending updates
      pendingUpdatesRef.current.push({ path, value });

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        // Process all pending updates at once
        // The last value written to each path, leaving out the ones that are
        // already in the styles (a drag that ends where it began changes nothing)
        const latest = new Map<string, string | number | boolean>();
        pendingUpdatesRef.current.forEach(({ path, value }) =>
          latest.set(path, value)
        );
        pendingUpdatesRef.current = [];
        const updates = [...latest]
          .filter(
            ([path, value]) =>
              path
                .split(".")
                .reduce<unknown>(
                  (node, key) =>
                    (node as Record<string, unknown> | null | undefined)?.[key],
                  currentStylesRef.current
                ) !== value
          )
          .map(([path, value]) => ({ path, value }));

        if (updates.length > 0) {
          // Start with a deep copy of current styles to preserve existing structure
          const partialUpdate = currentStylesRef.current
            ? JSON.parse(JSON.stringify(currentStylesRef.current))
            : {};

          updates.forEach(({ path, value }) => {
            const pathParts = path.split(".");
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            let current = partialUpdate as any;

            // Navigate to the parent object
            for (let i = 0; i < pathParts.length - 1; i++) {
              const key = pathParts[i];
              if (!current[key]) {
                current[key] = {};
              }
              current = current[key];
            }

            // Set the final value
            current[pathParts[pathParts.length - 1]] = value;
          });

          callbackRef.current(partialUpdate);
        }
      }, delay);
    },
    [delay]
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  // Return both methods
  return {
    debouncedCallback,
    debouncedPathUpdate,
  };
};

/**
 * Predefined style presets for quick application
 */
export const STYLE_PRESETS: Record<
  string,
  { name: string; description: string; styles: StyleVariables }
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
        theme: {
          primary: "#2563eb",
          secondary: "#64748b",
          accent: "#0ea5e9",
        },
        text: {
          primary: "#0f172a",
          secondary: "#475569",
          disabled: "#94a3b8",
        },
        backgrounds: {
          primary: "#ffffff",
          secondary: "#f8fafc",
          paper: "#ffffff",
        },
        border: "#e2e8f0",
      },
      layout: {
        margins: {
          page: "2cm",
          section: "1rem",
          element: "0.5rem",
        },
        paddings: {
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
        borders: {
          radius: "0.25rem",
          width: "1px",
        },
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
        theme: {
          primary: "#7c3aed",
          secondary: "#f59e0b",
          accent: "#ec4899",
        },
        text: {
          primary: "#1f2937",
          secondary: "#6b7280",
          disabled: "#9ca3af",
        },
        backgrounds: {
          primary: "#ffffff",
          secondary: "#faf5ff",
          paper: "#ffffff",
        },
        border: "#d1d5db",
      },
      layout: {
        margins: {
          page: "2.5cm",
          section: "1.5rem",
          element: "0.75rem",
        },
        paddings: {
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
        borders: {
          radius: "0.5rem",
          width: "2px",
        },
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
        theme: {
          primary: "#1f2937",
          secondary: "#6b7280",
          accent: "#b91c1c",
        },
        text: {
          primary: "#111827",
          secondary: "#4b5563",
          disabled: "#9ca3af",
        },
        backgrounds: {
          primary: "#ffffff",
          secondary: "#f9fafb",
          paper: "#ffffff",
        },
        border: "#d1d5db",
      },
      layout: {
        margins: {
          page: "2cm",
          section: "1rem",
          element: "0.5rem",
        },
        paddings: {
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
        borders: {
          radius: "0.125rem",
          width: "1px",
        },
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
        theme: {
          primary: "#000000",
          secondary: "#666666",
          accent: "#333333",
        },
        text: {
          primary: "#000000",
          secondary: "#666666",
          disabled: "#cccccc",
        },
        backgrounds: {
          primary: "#ffffff",
          secondary: "#ffffff",
          paper: "#ffffff",
        },
        border: "#e5e5e5",
      },
      layout: {
        margins: {
          page: "2cm",
          section: "1rem",
          element: "0.5rem",
        },
        paddings: {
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
        borders: {
          radius: "0",
          width: "0",
        },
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
