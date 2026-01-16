import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MarkdownRenderer } from '../MarkdownRenderer';

describe('MarkdownRenderer', () => {
  it('renders basic markdown content', () => {
    const content = '# Hello World\n\nThis is **bold** text.';
    render(<MarkdownRenderer content={content} />);
    
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Hello World');
    expect(screen.getByText('bold')).toBeInTheDocument();
  });

  it('handles empty content gracefully', () => {
    render(<MarkdownRenderer content="" />);
    expect(screen.getByText('No content to display')).toBeInTheDocument();
  });

  it('renders code blocks with syntax highlighting', () => {
    const content = '```javascript\nconsole.log("Hello");\n```';
    render(<MarkdownRenderer content={content} />);
    
    // Should render a code block (the exact structure depends on react-syntax-highlighter)
    // In our mock, it should contain the code content
    expect(screen.getByText(/console\.log\("Hello"\);/)).toBeInTheDocument();
  });

  it('renders inline code', () => {
    const content = 'Use `console.log()` for debugging.';
    render(<MarkdownRenderer content={content} />);
    
    expect(screen.getByText('console.log()')).toBeInTheDocument();
  });

  it('renders links with security attributes', () => {
    const content = '[Visit React](https://reactjs.org)';
    render(<MarkdownRenderer content={content} />);
    
    const link = screen.getByRole('link', { name: 'Visit React' });
    expect(link).toHaveAttribute('href', 'https://reactjs.org');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('renders lists correctly', () => {
    const content = '- Item 1\n- Item 2\n- Item 3';
    render(<MarkdownRenderer content={content} />);
    
    expect(screen.getByRole('list')).toBeInTheDocument();
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.getByText('Item 2')).toBeInTheDocument();
    expect(screen.getByText('Item 3')).toBeInTheDocument();
  });

  it('applies custom className', () => {
    const content = '# Test';
    const { container } = render(
      <MarkdownRenderer content={content} className="custom-class" />
    );
    
    expect(container.firstChild).toHaveClass('markdown-renderer', 'custom-class');
  });

  it('disables GFM when enableGFM is false', () => {
    const content = '~~strikethrough~~';
    render(<MarkdownRenderer content={content} enableGFM={false} />);
    
    // Without GFM, strikethrough should not be processed
    expect(screen.getByText('~~strikethrough~~')).toBeInTheDocument();
  });
});