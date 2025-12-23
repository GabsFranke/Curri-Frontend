/**
 * Markdown rendering utilities for the chat interface
 * 
 * This module provides secure markdown rendering with:
 * - XSS protection through content sanitization
 * - Syntax highlighting for code blocks
 * - GitHub Flavored Markdown support
 * - Consistent styling that matches the application theme
 * - Fallback handling for rendering errors
 */

export { MarkdownRenderer, type MarkdownRendererProps } from './MarkdownRenderer';
export { 
  markdownConfig, 
  createMarkdownComponents, 
  remarkPlugins 
} from './config';
export * from './types';
export * from './utils';

// Re-export types from react-markdown for convenience
export type { Components } from 'react-markdown';