import React, { Suspense, lazy } from "react";
import { Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Theme } from "@mui/material/styles";
import CircularProgress from "@mui/material/CircularProgress";

// Lazy load syntax highlighter - only loads when code blocks are present
const SyntaxHighlighter = lazy(() =>
  import("react-syntax-highlighter").then((mod) => ({
    default: mod.Prism,
  }))
);

/**
 * Base markdown configuration for consistent styling and security
 */
export const markdownConfig = {
  // Allowed HTML elements for security (excluding disallowed ones)
  allowedElements: [
    "p",
    "br",
    "strong",
    "em",
    "u",
    "del",
    "code",
    "pre",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "ul",
    "ol",
    "li",
    "blockquote",
    "a",
    "img",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "hr",
    "div",
    "span",
  ],

  // Skip HTML parsing for better security
  skipHtml: false,

  // URL transform for all elements (replaces deprecated transformImageUri)
  urlTransform: (url: string, key: string) => {
    // For image URLs (key === 'src'), apply image security logic
    if (key === "src") {
      // Only allow http and https protocols for images
      const allowedProtocols = ["http:", "https:"];
      try {
        const urlObj = new URL(url, window.location.origin);
        return allowedProtocols.includes(urlObj.protocol) ? url : "";
      } catch {
        return "";
      }
    }
    // For link URLs (key === 'href'), apply link security logic
    if (key === "href") {
      // Only allow http, https, and mailto protocols for links
      const allowedProtocols = ["http:", "https:", "mailto:"];
      try {
        const urlObj = new URL(url, window.location.origin);
        return allowedProtocols.includes(urlObj.protocol) ? url : "#";
      } catch {
        return "#";
      }
    }
    // Default fallback for other URL types
    return url;
  },
};

/**
 * Lazy-loaded code block component
 */
const CodeBlock = ({
  language,
  children,
}: {
  language: string;
  children: string;
}) => {
  const [style, setStyle] = React.useState<{ [key: string]: React.CSSProperties } | null>(null);

  // Only the one theme in use, loaded with the first code block.
  React.useEffect(() => {
    let active = true;
    import("react-syntax-highlighter/dist/esm/styles/prism/one-dark").then((mod) => {
      if (active) setStyle(mod.default);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!style) {
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          padding: "1rem",
          margin: "1rem 0",
          borderRadius: "8px",
          backgroundColor: "#282c34",
        }}
      >
        <CircularProgress size={20} />
      </div>
    );
  }

  const isJson = language.toLowerCase() === "json";

  return (
    <Suspense
      fallback={
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "1rem",
            margin: "1rem 0",
            borderRadius: "8px",
            backgroundColor: "#282c34",
          }}
        >
          <CircularProgress size={20} />
        </div>
      }
    >
      <SyntaxHighlighter
        style={style}
        language={language}
        PreTag="div"
        customStyle={{
          margin: "1rem 0",
          borderRadius: "8px",
          fontSize: "0.75rem",
          lineHeight: "1.5",
          ...(isJson && {
            maxHeight: "400px",
            overflowY: "auto",
          }),
        }}
      >
        {children}
      </SyntaxHighlighter>
    </Suspense>
  );
};

/**
 * Custom components for markdown rendering with consistent styling
 * Factory function that accepts MUI theme for dynamic theming
 */
export const createMarkdownComponents = (theme: Theme): Components => ({
  // Code blocks with syntax highlighting
  code: (
    props: React.HTMLAttributes<HTMLElement> & {
      inline?: boolean;
      className?: string;
      children?: React.ReactNode;
    }
  ) => {
    const { inline, className, children, ...restProps } = props;
    const match = /language-(\w+)/.exec(className || "");
    const language = match ? match[1] : "";

    if (!inline && language) {
      return <CodeBlock language={language}>{String(children).replace(/\n$/, "")}</CodeBlock>;
    }

    return (
      <code
        className={`inline-code ${className || ""}`}
        style={{
          backgroundColor: theme.palette.action.hover,
          padding: "0.125rem 0.25rem",
          borderRadius: theme.shape.borderRadius,
          fontSize: theme.typography.caption.fontSize,
          fontFamily: theme.tokens.font.mono,
          color: theme.palette.text.primary,
        }}
        {...restProps}
      >
        {children}
      </code>
    );
  },

  // Links with security and styling
  a: ({ href, children, ...props }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        color: theme.palette.primary.main,
        textDecoration: "none",
        borderBottom: "1px solid transparent",
        transition: "border-color 0.2s ease",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderBottomColor = theme.palette.primary.main;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderBottomColor = "transparent";
      }}
      {...props}
    >
      {children}
    </a>
  ),

  // Headings with consistent styling
  h1: ({ children, ...props }) => (
    <h1
      style={{
        fontSize: theme.typography.h2.fontSize,
        fontWeight: 600,
        margin: "1.5rem 0 1rem 0",
        lineHeight: 1.2,
        color: "inherit",
      }}
      {...props}
    >
      {children}
    </h1>
  ),

  h2: ({ children, ...props }) => (
    <h2
      style={{
        fontSize: theme.typography.h3.fontSize,
        fontWeight: 600,
        margin: "1.25rem 0 0.75rem 0",
        lineHeight: 1.3,
        color: "inherit",
      }}
      {...props}
    >
      {children}
    </h2>
  ),

  h3: ({ children, ...props }) => (
    <h3
      style={{
        fontSize: theme.typography.h4.fontSize,
        fontWeight: 600,
        margin: "1rem 0 0.5rem 0",
        lineHeight: 1.4,
        color: "inherit",
      }}
      {...props}
    >
      {children}
    </h3>
  ),

  // Paragraphs with proper spacing
  p: ({ children, ...props }) => (
    <p
      style={{
        margin: "0.75rem 0",
        lineHeight: 1.6,
        color: "inherit",
      }}
      {...props}
    >
      {children}
    </p>
  ),

  // Lists with proper styling
  ul: ({ children, ...props }) => (
    <ul
      style={{
        margin: "0.75rem 0",
        paddingLeft: "1.5rem",
        lineHeight: 1.6,
      }}
      {...props}
    >
      {children}
    </ul>
  ),

  ol: ({ children, ...props }) => (
    <ol
      style={{
        margin: "0.75rem 0",
        paddingLeft: "1.5rem",
        lineHeight: 1.6,
      }}
      {...props}
    >
      {children}
    </ol>
  ),

  // Blockquotes with styling
  blockquote: ({ children, ...props }) => (
    <blockquote
      style={{
        margin: "1rem 0",
        padding: "0.75rem 1rem",
        borderLeft: `4px solid ${theme.palette.divider}`,
        backgroundColor: theme.palette.action.hover,
        fontStyle: "italic",
        color: "inherit",
      }}
      {...props}
    >
      {children}
    </blockquote>
  ),

  // Tables with enhanced professional styling
  table: ({ children, ...props }) => (
    <div style={{ 
      overflowX: "auto", 
      margin: "1.5rem 0",
      borderRadius: typeof theme.shape.borderRadius === 'number' ? theme.shape.borderRadius * 2 : 8,
      border: `1px solid ${theme.palette.divider}`,
      padding: "0.5rem",
    }}>
      <table
        style={{
          width: "100%",
          borderCollapse: "separate",
          borderSpacing: "0.5rem",
          fontSize: theme.typography.body2.fontSize,
        }}
        {...props}
      >
        {children}
      </table>
    </div>
  ),

  thead: ({ children, ...props }) => (
    <thead
      style={{
        position: "sticky",
        top: 0,
        zIndex: 1,
      }}
      {...props}
    >
      {children}
    </thead>
  ),

  tbody: ({ children, ...props }) => (
    <tbody {...props}>
      {children}
    </tbody>
  ),

  tr: ({ children, ...props }) => (
    <tr {...props}>
      {children}
    </tr>
  ),

  th: ({ children, ...props }) => (
    <th
      style={{
        padding: "1rem 1.25rem",
        textAlign: "left",
        fontWeight: 600,
        fontSize: theme.typography.caption.fontSize,
        textTransform: "uppercase",
        letterSpacing: "0.5px",
        color: theme.palette.text.secondary,
        backgroundColor: theme.palette.mode === 'dark' 
          ? theme.palette.background.paper 
          : theme.palette.grey[50],
        borderRadius: typeof theme.shape.borderRadius === 'number' ? theme.shape.borderRadius : 4,
        whiteSpace: "nowrap",
      }}
      {...props}
    >
      {children}
    </th>
  ),

  td: ({ children, ...props }) => (
    <td
      style={{
        padding: "1rem 1.25rem",
        color: theme.palette.text.primary,
        lineHeight: 1.6,
        verticalAlign: "top",
        borderRadius: typeof theme.shape.borderRadius === 'number' ? theme.shape.borderRadius : 4,
      }}
      {...props}
    >
      {children}
    </td>
  ),

  // Horizontal rule
  hr: ({ ...props }) => (
    <hr
      style={{
        margin: "2rem 0",
        border: "none",
        borderTop: `1px solid ${theme.palette.divider}`,
      }}
      {...props}
    />
  ),
});

/**
 * Remark plugins configuration
 */
export const remarkPlugins = [
  // GitHub Flavored Markdown support
  remarkGfm,
];
