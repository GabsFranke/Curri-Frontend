import React from 'react';
import ReactMarkdown from 'react-markdown';
import { useTheme } from '@mui/material/styles';
import { markdownConfig, createMarkdownComponents, remarkPlugins } from './config';

export interface MarkdownRendererProps {
  /**
   * The markdown content to render
   */
  content: string;
  
  /**
   * Additional CSS class name for the container
   */
  className?: string;
  
  /**
   * Custom components to override default ones
   */
  components?: Record<string, React.ComponentType<unknown>>;
  
  /**
   * Whether to enable GitHub Flavored Markdown features
   * @default true
   */
  enableGFM?: boolean;
  
  /**
   * Custom styling for the markdown container
   */
  style?: React.CSSProperties;
}

/**
 * A secure and styled markdown renderer component
 * 
 * Features:
 * - XSS protection through allowlist and URL sanitization
 * - Syntax highlighting for code blocks
 * - GitHub Flavored Markdown support (tables, strikethrough, etc.)
 * - Consistent styling that matches the application theme
 * - Fallback handling for rendering errors
 * - Dynamic theming using MUI theme system
 */
export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  className = '',
  components = {},
  enableGFM = true,
  style = {}
}) => {
  const theme = useTheme();
  
  // Create theme-aware components
  const markdownComponents = React.useMemo(
    () => createMarkdownComponents(theme),
    [theme]
  );
  
  // Merge custom components with default ones
  const mergedComponents = {
    ...markdownComponents,
    ...components
  };
  
  // Handle empty or invalid content
  if (!content || typeof content !== 'string') {
    return (
      <div 
        className={`markdown-renderer ${className}`}
        style={style}
      >
        <p style={{ color: theme.palette.text.secondary, fontStyle: 'italic' }}>
          No content to display
        </p>
      </div>
    );
  }
  
  try {
    return (
      <div 
        className={`markdown-renderer ${className}`}
        style={{
          wordWrap: 'break-word',
          overflowWrap: 'break-word',
          ...style
        }}
      >
        <ReactMarkdown
          {...markdownConfig}
          components={mergedComponents}
          remarkPlugins={enableGFM ? remarkPlugins : []}
        >
          {content}
        </ReactMarkdown>
      </div>
    );
  } catch (error) {
    console.error('Markdown rendering error:', error);
    
    // Fallback to plain text display
    return (
      <div 
        className={`markdown-renderer markdown-error ${className}`}
        style={style}
      >
        <div style={{ 
          padding: '0.75rem',
          backgroundColor: theme.palette.warning.soft,
          border: `1px solid ${theme.palette.warning.line}`,
          borderRadius: `${theme.tokens.radius.sm}px`,
          marginBottom: '1rem',
          color: theme.palette.warning.text
        }}>
          <strong>Markdown rendering failed.</strong> Displaying as plain text.
        </div>
        <pre style={{
          whiteSpace: 'pre-wrap',
          fontFamily: 'inherit',
          margin: 0,
          lineHeight: 1.6
        }}>
          {content}
        </pre>
      </div>
    );
  }
};

export default MarkdownRenderer;