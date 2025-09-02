import React from "react";

// Mock react-syntax-highlighter for testing
const Prism = ({
  children,
  language,
  ...props
}: {
  children: React.ReactNode;
  language?: string;
  [key: string]: unknown;
}) => (
  <pre data-language={language} {...props}>
    <code>{children}</code>
  </pre>
);

const mockPrism = { Prism };
export default mockPrism;
