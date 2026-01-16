import React from "react";

// Mock react-markdown for testing
const ReactMarkdown: React.FC<{ children: string; [key: string]: unknown }> = ({
  children,
  _components = {},
  // Filter out react-markdown specific props that shouldn't be passed to DOM
  _allowedElements,
  _skipHtml,
  _urlTransform,
  _remarkPlugins,
  ...domProps
}) => {
  // Simple mock that renders the markdown as plain text with some basic processing
  let processedContent = children
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`(.+?)`/g, "<code>$1</code>")
    .replace(
      /\[(.+?)\]\((.+?)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    )
    .replace(/^- (.+)$/gm, "<li>$1</li>")
    .replace(/(<li>.*<\/li>)/s, "<ul>$1</ul>");

  // Handle code blocks
  processedContent = processedContent.replace(
    /```(\w+)?\n([\s\S]*?)```/g,
    (match, lang, code) => {
      return `<pre data-language="${
        lang || ""
      }"><code>${code.trim()}</code></pre>`;
    }
  );

  return (
    <div
      className="markdown-renderer"
      dangerouslySetInnerHTML={{ __html: processedContent }}
      {...domProps}
    />
  );
};

export default ReactMarkdown;
