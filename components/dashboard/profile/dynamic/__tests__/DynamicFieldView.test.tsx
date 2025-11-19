/**
 * DynamicFieldView Component Tests
 * 
 * Tests for the DynamicFieldView component that renders field values in read-only mode.
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { DynamicFieldView } from '../DynamicFieldView';
import { FieldDefinition } from '@/types/profile-schema.types';

// Create a test theme
const theme = createTheme();

// Wrapper component with theme
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ThemeProvider theme={theme}>{children}</ThemeProvider>
);

describe('DynamicFieldView', () => {
  describe('Text Fields', () => {
    it('renders text field value', () => {
      const field: FieldDefinition = {
        key: 'name',
        label: 'Name',
        type: 'text',
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value="John Doe" />
        </TestWrapper>
      );
      
      expect(screen.getByText('Name')).toBeInTheDocument();
      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });
    
    it('renders textarea field value with line breaks', () => {
      const field: FieldDefinition = {
        key: 'description',
        label: 'Description',
        type: 'textarea',
      };
      
      const value = 'Line 1\nLine 2\nLine 3';
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value={value} />
        </TestWrapper>
      );
      
      expect(screen.getByText('Description')).toBeInTheDocument();
      // Check that the text content includes all lines
      expect(screen.getByText((content, element) => {
        return element?.textContent === value;
      })).toBeInTheDocument();
    });
    
    it('renders empty state for empty text', () => {
      const field: FieldDefinition = {
        key: 'name',
        label: 'Name',
        type: 'text',
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value="" />
        </TestWrapper>
      );
      
      expect(screen.getByText('Name')).toBeInTheDocument();
      expect(screen.getByText('Not provided')).toBeInTheDocument();
    });
  });
  
  describe('Contact Fields', () => {
    it('renders email field as clickable link', () => {
      const field: FieldDefinition = {
        key: 'email',
        label: 'Email',
        type: 'email',
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value="test@example.com" />
        </TestWrapper>
      );
      
      const link = screen.getByRole('link', { name: /test@example.com/i });
      expect(link).toHaveAttribute('href', 'mailto:test@example.com');
    });
    
    it('renders phone field as clickable link', () => {
      const field: FieldDefinition = {
        key: 'phone',
        label: 'Phone',
        type: 'phone',
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value="+1234567890" />
        </TestWrapper>
      );
      
      const link = screen.getByRole('link', { name: /\+1234567890/i });
      expect(link).toHaveAttribute('href', 'tel:+1234567890');
    });
    
    it('renders url field as clickable link', () => {
      const field: FieldDefinition = {
        key: 'website',
        label: 'Website',
        type: 'url',
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value="https://example.com" />
        </TestWrapper>
      );
      
      const link = screen.getByRole('link', { name: /https:\/\/example.com/i });
      expect(link).toHaveAttribute('href', 'https://example.com');
      expect(link).toHaveAttribute('target', '_blank');
    });
  });
  
  describe('Date Fields', () => {
    it('renders date field with formatted value', () => {
      const field: FieldDefinition = {
        key: 'start_date',
        label: 'Start Date',
        type: 'date',
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value="2024-01-15" />
        </TestWrapper>
      );
      
      expect(screen.getByText('Start Date')).toBeInTheDocument();
      expect(screen.getByText('Jan 15, 2024')).toBeInTheDocument();
    });
    
    it('renders date range field', () => {
      const field: FieldDefinition = {
        key: 'dateRange',
        label: 'Employment Period',
        type: 'dateRange',
      };
      
      const value = {
        start_date: '2024-01-15',
        end_date: '2024-12-31',
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value={value} />
        </TestWrapper>
      );
      
      expect(screen.getByText('Employment Period')).toBeInTheDocument();
      expect(screen.getByText('Jan 15, 2024 - Dec 31, 2024')).toBeInTheDocument();
    });
    
    it('renders date range with "Present" for missing end date', () => {
      const field: FieldDefinition = {
        key: 'dateRange',
        label: 'Employment Period',
        type: 'dateRange',
      };
      
      const value = {
        start_date: '2024-01-15',
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value={value} />
        </TestWrapper>
      );
      
      expect(screen.getByText('Jan 15, 2024 - Present')).toBeInTheDocument();
    });
  });
  
  describe('Boolean Fields', () => {
    it('renders boolean field as Yes', () => {
      const field: FieldDefinition = {
        key: 'is_current',
        label: 'Current Position',
        type: 'boolean',
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value={true} />
        </TestWrapper>
      );
      
      expect(screen.getByText('Current Position')).toBeInTheDocument();
      expect(screen.getByText('Yes')).toBeInTheDocument();
    });
    
    it('renders boolean field as No', () => {
      const field: FieldDefinition = {
        key: 'is_current',
        label: 'Current Position',
        type: 'boolean',
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value={false} />
        </TestWrapper>
      );
      
      expect(screen.getByText('No')).toBeInTheDocument();
    });
  });
  
  describe('Select Fields', () => {
    it('renders select field with label', () => {
      const field: FieldDefinition = {
        key: 'level',
        label: 'Experience Level',
        type: 'select',
        options: [
          { value: 'junior', label: 'Junior' },
          { value: 'mid', label: 'Mid-Level' },
          { value: 'senior', label: 'Senior' },
        ],
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value="senior" />
        </TestWrapper>
      );
      
      expect(screen.getByText('Experience Level')).toBeInTheDocument();
      expect(screen.getByText('Senior')).toBeInTheDocument();
    });
    
    it('renders multiSelect field as chips', () => {
      const field: FieldDefinition = {
        key: 'skills',
        label: 'Skills',
        type: 'multiSelect',
        options: [
          { value: 'js', label: 'JavaScript' },
          { value: 'ts', label: 'TypeScript' },
          { value: 'react', label: 'React' },
        ],
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value={['js', 'ts', 'react']} />
        </TestWrapper>
      );
      
      expect(screen.getByText('Skills')).toBeInTheDocument();
      expect(screen.getByText('JavaScript')).toBeInTheDocument();
      expect(screen.getByText('TypeScript')).toBeInTheDocument();
      expect(screen.getByText('React')).toBeInTheDocument();
    });
  });
  
  describe('Number Fields', () => {
    it('renders number field with formatting', () => {
      const field: FieldDefinition = {
        key: 'salary',
        label: 'Salary',
        type: 'number',
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value={100000} />
        </TestWrapper>
      );
      
      expect(screen.getByText('Salary')).toBeInTheDocument();
      expect(screen.getByText('100,000')).toBeInTheDocument();
    });
  });
  
  describe('Highlights Fields', () => {
    it('renders highlights as bullet list', () => {
      const field: FieldDefinition = {
        key: 'highlights',
        label: 'Key Achievements',
        type: 'highlights',
      };
      
      const value = [
        'Led team of 5 developers',
        'Shipped 3 major features',
        'Improved performance by 40%',
      ];
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value={value} />
        </TestWrapper>
      );
      
      expect(screen.getByText('Key Achievements')).toBeInTheDocument();
      expect(screen.getByText('Led team of 5 developers')).toBeInTheDocument();
      expect(screen.getByText('Shipped 3 major features')).toBeInTheDocument();
      expect(screen.getByText('Improved performance by 40%')).toBeInTheDocument();
    });
    
    it('renders empty state for empty highlights array', () => {
      const field: FieldDefinition = {
        key: 'highlights',
        label: 'Key Achievements',
        type: 'highlights',
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value={[]} />
        </TestWrapper>
      );
      
      expect(screen.getByText('Key Achievements')).toBeInTheDocument();
      expect(screen.getByText('Not provided')).toBeInTheDocument();
    });
  });
  
  describe('Links Fields', () => {
    it('renders links as clickable list', () => {
      const field: FieldDefinition = {
        key: 'links',
        label: 'Links',
        type: 'links',
      };
      
      const value = [
        { key: 'GitHub', value: 'https://github.com/user' },
        { key: 'LinkedIn', value: 'https://linkedin.com/in/user' },
      ];
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value={value} />
        </TestWrapper>
      );
      
      expect(screen.getByText('Links')).toBeInTheDocument();
      
      const githubLink = screen.getByRole('link', { name: /GitHub/i });
      expect(githubLink).toHaveAttribute('href', 'https://github.com/user');
      
      const linkedinLink = screen.getByRole('link', { name: /LinkedIn/i });
      expect(linkedinLink).toHaveAttribute('href', 'https://linkedin.com/in/user');
    });
  });
  
  describe('Metadata Fields', () => {
    it('renders metadata as formatted JSON', () => {
      const field: FieldDefinition = {
        key: 'metadata',
        label: 'Metadata',
        type: 'metadata',
      };
      
      const value = {
        key1: 'value1',
        key2: 'value2',
      };
      
      const { container } = render(
        <TestWrapper>
          <DynamicFieldView field={field} value={value} />
        </TestWrapper>
      );
      
      expect(screen.getByText('Metadata')).toBeInTheDocument();
      // Check that JSON content is rendered in a pre tag
      const preElement = container.querySelector('pre');
      expect(preElement).toBeInTheDocument();
      expect(preElement?.textContent).toContain('key1');
      expect(preElement?.textContent).toContain('value1');
      expect(preElement?.textContent).toContain('key2');
      expect(preElement?.textContent).toContain('value2');
    });
  });
  
  describe('Custom Format Function', () => {
    it('uses custom format function when provided', () => {
      const field: FieldDefinition = {
        key: 'custom',
        label: 'Custom Field',
        type: 'text',
        format: (value: unknown) => `Custom: ${String(value).toUpperCase()}`,
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value="test" />
        </TestWrapper>
      );
      
      expect(screen.getByText('Custom Field')).toBeInTheDocument();
      expect(screen.getByText('Custom: TEST')).toBeInTheDocument();
    });
  });
  
  describe('Props', () => {
    it('hides label when hideLabel is true', () => {
      const field: FieldDefinition = {
        key: 'name',
        label: 'Name',
        type: 'text',
      };
      
      render(
        <TestWrapper>
          <DynamicFieldView field={field} value="John Doe" hideLabel />
        </TestWrapper>
      );
      
      expect(screen.queryByText('Name')).not.toBeInTheDocument();
      expect(screen.getByText('John Doe')).toBeInTheDocument();
    });
    
    it('hides empty state when showEmpty is false', () => {
      const field: FieldDefinition = {
        key: 'name',
        label: 'Name',
        type: 'text',
      };
      
      const { container } = render(
        <TestWrapper>
          <DynamicFieldView field={field} value="" showEmpty={false} />
        </TestWrapper>
      );
      
      expect(container.firstChild).toBeNull();
    });
    
    it('applies custom className', () => {
      const field: FieldDefinition = {
        key: 'name',
        label: 'Name',
        type: 'text',
      };
      
      const { container } = render(
        <TestWrapper>
          <DynamicFieldView field={field} value="John Doe" className="custom-class" />
        </TestWrapper>
      );
      
      expect(container.querySelector('.custom-class')).toBeInTheDocument();
    });
  });
});
