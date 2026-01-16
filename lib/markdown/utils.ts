/**
 * Utility functions for markdown processing and security
 */

/**
 * Sanitizes markdown content by removing potentially dangerous elements
 * while preserving formatting
 */
export function sanitizeMarkdownContent(content: string): string {
  if (!content || typeof content !== 'string') {
    return '';
  }
  
  // Remove script tags and their content
  let sanitized = content.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
  
  // Remove style tags and their content
  sanitized = sanitized.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '');
  
  // Remove iframe tags
  sanitized = sanitized.replace(/<iframe\b[^>]*>.*?<\/iframe>/gi, '');
  
  // Remove object and embed tags
  sanitized = sanitized.replace(/<(object|embed)\b[^>]*>.*?<\/\1>/gi, '');
  
  // Remove form elements
  sanitized = sanitized.replace(/<(form|input|button|select|textarea)\b[^>]*>.*?<\/\1>/gi, '');
  
  // Remove javascript: and data: URLs
  sanitized = sanitized.replace(/(?:javascript|data):[^"'\s>]*/gi, '');
  
  return sanitized.trim();
}

/**
 * Extracts plain text from markdown content for preview purposes
 */
export function extractPlainText(markdown: string, maxLength?: number): string {
  if (!markdown || typeof markdown !== 'string') {
    return '';
  }
  
  let text = markdown
    // Remove code blocks
    .replace(/```[\s\S]*?```/g, '[code]')
    // Remove inline code
    .replace(/`[^`]+`/g, '[code]')
    // Remove headers
    .replace(/^#{1,6}\s+/gm, '')
    // Remove bold/italic
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    // Remove links but keep text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    // Remove images
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    // Remove blockquotes
    .replace(/^>\s+/gm, '')
    // Remove list markers
    .replace(/^[\s]*[-*+]\s+/gm, '')
    .replace(/^[\s]*\d+\.\s+/gm, '')
    // Remove horizontal rules
    .replace(/^---+$/gm, '')
    // Clean up whitespace
    .replace(/\n\s*\n/g, '\n')
    .replace(/^\s+|\s+$/g, '')
    .replace(/\s+/g, ' ');
  
  if (maxLength && text.length > maxLength) {
    text = text.substring(0, maxLength).trim() + '...';
  }
  
  return text;
}

/**
 * Checks if content contains markdown syntax
 */
export function hasMarkdownSyntax(content: string): boolean {
  if (!content || typeof content !== 'string') {
    return false;
  }
  
  const markdownPatterns = [
    /^#{1,6}\s+/m,           // Headers
    /\*\*[^*]+\*\*/,         // Bold
    /\*[^*]+\*/,             // Italic
    /__[^_]+__/,             // Bold (underscore)
    /_[^_]+_/,               // Italic (underscore)
    /`[^`]+`/,               // Inline code
    /```[\s\S]*?```/,        // Code blocks
    /\[([^\]]+)\]\([^)]+\)/, // Links
    /!\[([^\]]*)\]\([^)]+\)/, // Images
    /^>\s+/m,                // Blockquotes
    /^[\s]*[-*+]\s+/m,       // Unordered lists
    /^[\s]*\d+\.\s+/m,       // Ordered lists
    /^\|.*\|$/m,             // Tables
    /^---+$/m,               // Horizontal rules
    /~~[^~]+~~/              // Strikethrough
  ];
  
  return markdownPatterns.some(pattern => pattern.test(content));
}

/**
 * Estimates the complexity of markdown content for rendering optimization
 */
export function estimateMarkdownComplexity(content: string): 'low' | 'medium' | 'high' {
  if (!content || typeof content !== 'string') {
    return 'low';
  }
  
  let complexity = 0;
  
  // Count various markdown elements
  const codeBlocks = (content.match(/```[\s\S]*?```/g) || []).length;
  const inlineCode = (content.match(/`[^`]+`/g) || []).length;
  const links = (content.match(/\[([^\]]+)\]\([^)]+\)/g) || []).length;
  const images = (content.match(/!\[([^\]]*)\]\([^)]+\)/g) || []).length;
  const tables = (content.match(/^\|.*\|$/gm) || []).length;
  const headers = (content.match(/^#{1,6}\s+/gm) || []).length;
  
  // Weight different elements
  complexity += codeBlocks * 3;      // Code blocks are expensive to render
  complexity += inlineCode * 1;
  complexity += links * 1;
  complexity += images * 2;          // Images require loading
  complexity += tables * 2;          // Tables are complex to render
  complexity += headers * 0.5;
  
  // Factor in content length
  const lengthFactor = Math.floor(content.length / 1000);
  complexity += lengthFactor;
  
  if (complexity <= 5) return 'low';
  if (complexity <= 15) return 'medium';
  return 'high';
}

/**
 * Truncates markdown content while preserving structure
 */
export function truncateMarkdown(content: string, maxLength: number): string {
  if (!content || content.length <= maxLength) {
    return content;
  }
  
  // Try to find a good breaking point (end of paragraph, sentence, etc.)
  const truncated = content.substring(0, maxLength);
  
  // Look for natural breaking points in reverse order
  const breakPoints = ['\n\n', '. ', '! ', '? ', '\n', ' '];
  
  for (const breakPoint of breakPoints) {
    const lastIndex = truncated.lastIndexOf(breakPoint);
    if (lastIndex > maxLength * 0.8) { // Don't break too early
      return truncated.substring(0, lastIndex + breakPoint.length).trim() + '...';
    }
  }
  
  // If no good breaking point found, just truncate
  return truncated.trim() + '...';
}