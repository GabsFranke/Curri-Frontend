# Markdown Rendering Utilities

This module provides secure markdown rendering capabilities for the chat interface with the following features:

## Features

- **XSS Protection**: Content sanitization and URL validation
- **Syntax Highlighting**: Code blocks with syntax highlighting using Prism
- **GitHub Flavored Markdown**: Tables, strikethrough, task lists, and more
- **Consistent Styling**: Professional appearance that matches the application theme
- **Fallback Handling**: Graceful degradation when rendering fails
- **TypeScript Support**: Full type safety and IntelliSense

## Installation

The following dependencies are required and have been installed:

```bash
npm install react-markdown remark-gfm react-syntax-highlighter
npm install --save-dev @types/react-syntax-highlighter
```

## Usage

### Basic Usage

```tsx
import { MarkdownRenderer } from '@/lib/markdown';

function MyComponent() {
  const content = `
# Hello World

This is **bold** and this is *italic*.

\`\`\`javascript
console.log("Hello, world!");
\`\`\`
  `;

  return <MarkdownRenderer content={content} />;
}
```

### Advanced Usage

```tsx
import { MarkdownRenderer, markdownComponents } from '@/lib/markdown';

function MyComponent() {
  const customComponents = {
    ...markdownComponents,
    // Override specific components
    h1: ({ children, ...props }) => (
      <h1 style={{ color: 'red' }} {...props}>
        {children}
      </h1>
    )
  };

  return (
    <MarkdownRenderer
      content={content}
      components={customComponents}
      className="my-custom-class"
      style={{ maxWidth: '600px' }}
      enableGFM={true}
    />
  );
}
```

## Security Features

### URL Sanitization
- Only allows `http:`, `https:`, and `mailto:` protocols
- Blocks `javascript:` and `data:` URLs
- Invalid URLs are replaced with `#`

### Content Filtering
- Removes dangerous HTML elements (`script`, `style`, `iframe`, etc.)
- Allows safe markdown elements only
- Sanitizes user input before rendering

### XSS Protection
- Uses react-markdown's built-in sanitization
- Validates and transforms all URLs and images
- Prevents code injection through markdown content

## Styling

The markdown renderer includes consistent styling for:

- **Typography**: Proper font sizes, weights, and spacing
- **Code Blocks**: Syntax highlighting with the One Dark theme
- **Tables**: Professional table styling with borders and hover effects
- **Links**: Styled links with hover effects and security attributes
- **Lists**: Proper indentation and bullet styling
- **Blockquotes**: Styled with left border and background

## Performance

- **Lazy Loading**: Components are rendered on-demand
- **Error Boundaries**: Graceful fallback to plain text on errors
- **Optimized Rendering**: Minimal re-renders with proper memoization
- **Bundle Size**: Tree-shakeable exports for optimal bundle size

## API Reference

### MarkdownRenderer Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | `string` | - | The markdown content to render |
| `className` | `string` | `''` | Additional CSS class name |
| `components` | `Record<string, ComponentType>` | `{}` | Custom component overrides |
| `enableGFM` | `boolean` | `true` | Enable GitHub Flavored Markdown |
| `style` | `CSSProperties` | `{}` | Inline styles for container |

### Utility Functions

- `sanitizeMarkdownContent(content: string)`: Sanitizes markdown content
- `extractPlainText(markdown: string, maxLength?: number)`: Extracts plain text
- `hasMarkdownSyntax(content: string)`: Checks if content contains markdown
- `estimateMarkdownComplexity(content: string)`: Estimates rendering complexity
- `truncateMarkdown(content: string, maxLength: number)`: Truncates while preserving structure

## Examples

### Code Highlighting

```markdown
\`\`\`typescript
interface User {
  id: number;
  name: string;
  email: string;
}
\`\`\`
```

### Tables

```markdown
| Feature | Status | Notes |
|---------|--------|-------|
| Syntax Highlighting | ✅ | Prism.js |
| Tables | ✅ | GFM Support |
| Security | ✅ | XSS Protection |
```

### Task Lists

```markdown
- [x] Install dependencies
- [x] Create configuration
- [x] Add security features
- [ ] Write tests
```

## Requirements Satisfied

This implementation satisfies the following requirements from the spec:

- **3.1**: Markdown syntax rendering with proper formatting
- **3.2**: Code blocks with syntax highlighting
- **3.3**: Clickable and visually distinct links
- **3.4**: Proper list formatting with indentation and bullets
- **3.5**: Typography hierarchy for headers
- **3.6**: Fallback to plain text display on rendering failures