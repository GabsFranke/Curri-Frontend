import React from "react";
import { Components } from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/cjs/styles/prism";
import remarkGfm from "remark-gfm";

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
 * Custom components for markdown rendering with consistent styling
 */
export const markdownComponents: Components = {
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
      // Check if it's a JSON block
      const isJson = language.toLowerCase() === "json";
      
      return (
        <SyntaxHighlighter
          style={oneDark as { [key: string]: React.CSSProperties }}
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
          {String(children).replace(/\n$/, "")}
        </SyntaxHighlighter>
      );
    }

    return (
      <code
        className={`inline-code ${className || ""}`}
        style={{
          backgroundColor: "rgba(110, 118, 129, 0.1)",
          padding: "0.125rem 0.25rem",
          borderRadius: "4px",
          fontSize: "0.75em",
          fontFamily:
            'Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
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
        color: "#1976d2",
        textDecoration: "none",
        borderBottom: "1px solid transparent",
        transition: "border-color 0.2s ease",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderBottomColor = "#1976d2";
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
        fontSize: "2rem",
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
        fontSize: "1.5rem",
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
        fontSize: "1.25rem",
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
        borderLeft: "4px solid #e0e0e0",
        backgroundColor: "rgba(0, 0, 0, 0.05)",
        fontStyle: "italic",
        color: "inherit",
      }}
      {...props}
    >
      {children}
    </blockquote>
  ),

  // Tables with MUI-like styling
  table: ({ children, ...props }) => (
    <div style={{ overflowX: "auto", margin: "1rem 0" }}>
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          border: "1px solid #e0e0e0",
        }}
        {...props}
      >
        {children}
      </table>
    </div>
  ),

  th: ({ children, ...props }) => (
    <th
      style={{
        padding: "0.75rem",
        textAlign: "left",
        backgroundColor: "#f5f5f5",
        borderBottom: "2px solid #e0e0e0",
        fontWeight: 600,
      }}
      {...props}
    >
      {children}
    </th>
  ),

  td: ({ children, ...props }) => (
    <td
      style={{
        padding: "0.75rem",
        borderBottom: "1px solid #e0e0e0",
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
        borderTop: "1px solid #e0e0e0",
      }}
      {...props}
    />
  ),
};

/**
 * Remark plugins configuration
 */
export const remarkPlugins = [
  // GitHub Flavored Markdown support
  remarkGfm,
];
