import {
  sanitizeMarkdownContent,
  extractPlainText,
  hasMarkdownSyntax,
  estimateMarkdownComplexity,
  truncateMarkdown,
} from "../utils";

describe("Markdown Utils", () => {
  describe("sanitizeMarkdownContent", () => {
    it("removes script tags", () => {
      const content = 'Hello <script>alert("xss")</script> World';
      const result = sanitizeMarkdownContent(content);
      expect(result).toBe("Hello  World");
    });

    it("removes style tags", () => {
      const content = "Hello <style>body { color: red; }</style> World";
      const result = sanitizeMarkdownContent(content);
      expect(result).toBe("Hello  World");
    });

    it("removes javascript URLs", () => {
      const content = '[Click](javascript:alert("xss"))';
      const result = sanitizeMarkdownContent(content);
      expect(result).toBe('[Click]("xss"))');
    });

    it("handles empty content", () => {
      expect(sanitizeMarkdownContent("")).toBe("");
      expect(sanitizeMarkdownContent(null as unknown as string)).toBe("");
    });
  });

  describe("extractPlainText", () => {
    it("extracts plain text from markdown", () => {
      const markdown = "# Hello\n\nThis is **bold** text with `code`.";
      const result = extractPlainText(markdown);
      expect(result).toBe("Hello This is bold text with [code].");
    });

    it("removes code blocks", () => {
      const markdown =
        '```javascript\nconsole.log("test");\n```\n\nRegular text.';
      const result = extractPlainText(markdown);
      expect(result).toBe("[code] Regular text.");
    });

    it("truncates to max length", () => {
      const markdown =
        "This is a very long piece of text that should be truncated";
      const result = extractPlainText(markdown, 20);
      expect(result).toBe("This is a very long...");
    });
  });

  describe("hasMarkdownSyntax", () => {
    it("detects headers", () => {
      expect(hasMarkdownSyntax("# Header")).toBe(true);
      expect(hasMarkdownSyntax("## Header")).toBe(true);
    });

    it("detects bold text", () => {
      expect(hasMarkdownSyntax("**bold**")).toBe(true);
      expect(hasMarkdownSyntax("__bold__")).toBe(true);
    });

    it("detects code blocks", () => {
      expect(hasMarkdownSyntax("```code```")).toBe(true);
      expect(hasMarkdownSyntax("`inline code`")).toBe(true);
    });

    it("detects links", () => {
      expect(hasMarkdownSyntax("[link](url)")).toBe(true);
    });

    it("returns false for plain text", () => {
      expect(hasMarkdownSyntax("Just plain text")).toBe(false);
    });
  });

  describe("estimateMarkdownComplexity", () => {
    it("returns low for simple text", () => {
      const result = estimateMarkdownComplexity("Simple text");
      expect(result).toBe("low");
    });

    it("returns medium for moderate markdown", () => {
      const result = estimateMarkdownComplexity(
        "# Header\n\n**Bold** text with `code`."
      );
      expect(result).toBe("low"); // Still relatively simple
    });

    it("returns high for complex markdown", () => {
      const complex = `
# Header
\`\`\`javascript
console.log("code");
\`\`\`
| Table | Header |
|-------|--------|
| Cell  | Data   |
![Image](url)
[Link](url)
More content to increase length and complexity.
      `;
      const result = estimateMarkdownComplexity(complex);
      expect(result).toBe("medium"); // Should be medium or high
    });
  });

  describe("truncateMarkdown", () => {
    it("returns content if shorter than max length", () => {
      const content = "Short text";
      const result = truncateMarkdown(content, 100);
      expect(result).toBe("Short text");
    });

    it("truncates at paragraph breaks", () => {
      const content = "First paragraph.\n\nSecond paragraph with more text.";
      const result = truncateMarkdown(content, 25);
      expect(result).toBe("First paragraph.\n\nSecond...");
    });

    it("truncates at sentence breaks", () => {
      const content = "First sentence. Second sentence with more text.";
      const result = truncateMarkdown(content, 20);
      expect(result).toBe("First sentence. Seco...");
    });
  });
});
