/**
 * DynamicField Component Tests
 * 
 * Tests for the DynamicField component covering all field types,
 * validation, accessibility, and responsive behavior.
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DynamicField } from '../DynamicField';
import { FieldDefinition, ValidationError } from '@/types/profile-schema.types';

// Mock the date picker components
jest.mock('@mui/x-date-pickers/DatePicker', () => ({
  DatePicker: ({ label, value, onChange, slotProps }: { label: string; value: unknown; onChange: (val: unknown) => void; slotProps?: { textField?: { inputProps?: Record<string, unknown> } } }) => (
    <div data-testid="date-picker">
      <input
        type="date"
        aria-label={label}
        value={(value as string) || ''}
        onChange={(e) => onChange(e.target.value)}
        {...(slotProps?.textField?.inputProps as Record<string, string | number | readonly string[] | undefined>)}
      />
    </div>
  ),
}));

jest.mock('@mui/x-date-pickers/LocalizationProvider', () => ({
  LocalizationProvider: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('@mui/x-date-pickers/AdapterDateFns', () => ({
  AdapterDateFns: jest.fn(),
}));

// Mock the complex components
jest.mock('../../shared/HighlightsManager', () => ({
  __esModule: true,
  default: ({ highlights, onHighlightsChange }: { highlights: string[]; onHighlightsChange: (val: string[]) => void }) => (
    <div data-testid="highlights-manager">
      <button onClick={() => onHighlightsChange([...highlights, 'New highlight'])}>
        Add Highlight
      </button>
    </div>
  ),
}));

jest.mock('../../shared/LinksManager', () => ({
  __esModule: true,
  default: ({ links, onLinksChange }: { links: Array<{ key: string; value: string }>; onLinksChange: (val: Array<{ key: string; value: string }>) => void }) => (
    <div data-testid="links-manager">
      <button onClick={() => onLinksChange([...links, { key: 'GitHub', value: 'https://github.com' }])}>
        Add Link
      </button>
    </div>
  ),
}));

jest.mock('../../shared/MetadataEditor', () => ({
  __esModule: true,
  MetadataEditor: ({ initialData, onDataChange }: { initialData: Record<string, unknown>; onDataChange: (val: Record<string, unknown>) => void }) => (
    <div data-testid="metadata-editor">
      <button onClick={() => onDataChange({ ...initialData, newKey: 'newValue' })}>
        Update Metadata
      </button>
    </div>
  ),
}));

describe('DynamicField', () => {
  describe('Text Field Types', () => {
    it('renders text field correctly', () => {
      const field: FieldDefinition = {
        key: 'name',
        label: 'Name',
        type: 'text',
        required: true,
        placeholder: 'Enter your name',
      };
      
      const onChange = jest.fn();
      render(<DynamicField field={field} value="" onChange={onChange} />);
      
      const input = screen.getByLabelText(/name/i);
      expect(input).toBeInTheDocument();
      expect(input).toHaveAttribute('type', 'text');
      expect(input).toHaveAttribute('placeholder', 'Enter your name');
    });
    
    it('handles text input changes', () => {
      const field: FieldDefinition = {
        key: 'name',
        label: 'Name',
        type: 'text',
      };
      
      const onChange = jest.fn();
      render(<DynamicField field={field} value="" onChange={onChange} />);
      
      const input = screen.getByLabelText(/name/i) as HTMLInputElement;
      fireEvent.change(input, { target: { value: 'John Doe' } });
      
      expect(onChange).toHaveBeenCalledWith('John Doe');
    });
    
    it('renders email field with correct type', () => {
      const field: FieldDefinition = {
        key: 'email',
        label: 'Email',
        type: 'email',
      };
      
      render(<DynamicField field={field} value="" onChange={jest.fn()} />);
      
      const input = screen.getByLabelText(/email/i);
      expect(input).toHaveAttribute('type', 'email');
    });
    
    it('renders textarea field', () => {
      const field: FieldDefinition = {
        key: 'description',
        label: 'Description',
        type: 'textarea',
        rows: 4,
      };
      
      render(<DynamicField field={field} value="" onChange={jest.fn()} />);
      
      const textarea = screen.getByLabelText(/description/i);
      expect(textarea).toBeInTheDocument();
      expect(textarea.tagName).toBe('TEXTAREA');
    });
  });
  
  describe('Number Field', () => {
    it('renders number field correctly', () => {
      const field: FieldDefinition = {
        key: 'age',
        label: 'Age',
        type: 'number',
        min: 0,
        max: 120,
      };
      
      render(<DynamicField field={field} value={25} onChange={jest.fn()} />);
      
      const input = screen.getByLabelText(/age/i);
      expect(input).toHaveAttribute('type', 'number');
      expect(input).toHaveValue(25);
    });
    
    it('handles number input changes', () => {
      const field: FieldDefinition = {
        key: 'age',
        label: 'Age',
        type: 'number',
      };
      
      const onChange = jest.fn();
      render(<DynamicField field={field} value={null} onChange={onChange} />);
      
      const input = screen.getByLabelText(/age/i) as HTMLInputElement;
      fireEvent.change(input, { target: { value: '30' } });
      
      expect(onChange).toHaveBeenCalledWith(30);
    });
  });
  
  describe('Boolean Field', () => {
    it('renders checkbox correctly', () => {
      const field: FieldDefinition = {
        key: 'active',
        label: 'Active',
        type: 'boolean',
      };
      
      render(<DynamicField field={field} value={false} onChange={jest.fn()} />);
      
      const checkbox = screen.getByRole('checkbox');
      expect(checkbox).toBeInTheDocument();
      expect(checkbox).not.toBeChecked();
    });
    
    it('handles checkbox changes', () => {
      const field: FieldDefinition = {
        key: 'active',
        label: 'Active',
        type: 'boolean',
      };
      
      const onChange = jest.fn();
      render(<DynamicField field={field} value={false} onChange={onChange} />);
      
      const checkbox = screen.getByRole('checkbox') as HTMLInputElement;
      fireEvent.click(checkbox);
      
      expect(onChange).toHaveBeenCalledWith(true);
    });
  });
  
  describe('Select Field', () => {
    it('renders select field correctly', () => {
      const field: FieldDefinition = {
        key: 'country',
        label: 'Country',
        type: 'select',
        options: [
          { value: 'us', label: 'United States' },
          { value: 'uk', label: 'United Kingdom' },
        ],
      };
      
      render(<DynamicField field={field} value="" onChange={jest.fn()} />);
      
      expect(screen.getByLabelText(/country/i)).toBeInTheDocument();
    });
  });
  
  describe('Multi-Select Field', () => {
    it('renders multi-select field correctly', () => {
      const field: FieldDefinition = {
        key: 'skills',
        label: 'Skills',
        type: 'multiSelect',
        options: [
          { value: 'js', label: 'JavaScript' },
          { value: 'ts', label: 'TypeScript' },
        ],
      };
      
      render(<DynamicField field={field} value={[]} onChange={jest.fn()} />);
      
      expect(screen.getByLabelText(/skills/i)).toBeInTheDocument();
    });
  });
  
  describe('Date Field', () => {
    it('renders date picker correctly', () => {
      const field: FieldDefinition = {
        key: 'birthdate',
        label: 'Birth Date',
        type: 'date',
      };
      
      render(<DynamicField field={field} value={null} onChange={jest.fn()} />);
      
      expect(screen.getByTestId('date-picker')).toBeInTheDocument();
    });
  });
  
  describe('Highlights Field', () => {
    it('renders highlights manager', () => {
      const field: FieldDefinition = {
        key: 'highlights',
        label: 'Highlights',
        type: 'highlights',
      };
      
      render(<DynamicField field={field} value={[]} onChange={jest.fn()} />);
      
      expect(screen.getByTestId('highlights-manager')).toBeInTheDocument();
    });
    
    it('handles highlights changes', () => {
      const field: FieldDefinition = {
        key: 'highlights',
        label: 'Highlights',
        type: 'highlights',
      };
      
      const onChange = jest.fn();
      render(<DynamicField field={field} value={[]} onChange={onChange} />);
      
      const addButton = screen.getByText('Add Highlight');
      fireEvent.click(addButton);
      
      expect(onChange).toHaveBeenCalledWith(['New highlight']);
    });
  });
  
  describe('Links Field', () => {
    it('renders links manager', () => {
      const field: FieldDefinition = {
        key: 'links',
        label: 'Links',
        type: 'links',
      };
      
      render(<DynamicField field={field} value={[]} onChange={jest.fn()} />);
      
      expect(screen.getByTestId('links-manager')).toBeInTheDocument();
    });
  });
  
  describe('Metadata Field', () => {
    it('renders metadata editor', () => {
      const field: FieldDefinition = {
        key: 'metadata',
        label: 'Facts',
        type: 'metadata',
      };
      
      render(<DynamicField field={field} value={{}} onChange={jest.fn()} />);
      
      expect(screen.getByTestId('metadata-editor')).toBeInTheDocument();
    });
  });
  
  describe('Validation', () => {
    it('displays validation errors', () => {
      const field: FieldDefinition = {
        key: 'name',
        label: 'Name',
        type: 'text',
        required: true,
      };
      
      const errors: ValidationError[] = [
        {
          field: 'name',
          message: 'Name is required',
          rule: 'required',
        },
      ];
      
      render(<DynamicField field={field} value="" onChange={jest.fn()} errors={errors} />);
      
      expect(screen.getByText('Name is required')).toBeInTheDocument();
    });
    
    it('shows error state on input', () => {
      const field: FieldDefinition = {
        key: 'email',
        label: 'Email',
        type: 'email',
      };
      
      const errors: ValidationError[] = [
        {
          field: 'email',
          message: 'Invalid email',
          rule: 'email',
        },
      ];
      
      render(<DynamicField field={field} value="invalid" onChange={jest.fn()} errors={errors} />);
      
      const input = screen.getByLabelText(/email/i);
      expect(input).toHaveAttribute('aria-invalid', 'true');
    });
  });
  
  describe('Accessibility', () => {
    it('has proper ARIA labels', () => {
      const field: FieldDefinition = {
        key: 'name',
        label: 'Full Name',
        type: 'text',
        required: true,
      };
      
      render(<DynamicField field={field} value="" onChange={jest.fn()} />);
      
      const input = screen.getByLabelText(/full name/i);
      expect(input).toHaveAttribute('aria-label', 'Full Name');
      expect(input).toHaveAttribute('aria-required', 'true');
    });
    
    it('supports custom ARIA labels', () => {
      const field: FieldDefinition = {
        key: 'name',
        label: 'Name',
        type: 'text',
      };
      
      render(
        <DynamicField
          field={field}
          value=""
          onChange={jest.fn()}
          ariaLabel="Custom label"
        />
      );
      
      const input = screen.getByLabelText('Custom label');
      expect(input).toBeInTheDocument();
    });
  });
  
  describe('Disabled State', () => {
    it('disables field when disabled prop is true', () => {
      const field: FieldDefinition = {
        key: 'name',
        label: 'Name',
        type: 'text',
      };
      
      render(<DynamicField field={field} value="" onChange={jest.fn()} disabled />);
      
      const input = screen.getByLabelText(/name/i);
      expect(input).toBeDisabled();
    });
    
    it('disables field when field.disabled is true', () => {
      const field: FieldDefinition = {
        key: 'name',
        label: 'Name',
        type: 'text',
        disabled: true,
      };
      
      render(<DynamicField field={field} value="" onChange={jest.fn()} />);
      
      const input = screen.getByLabelText(/name/i);
      expect(input).toBeDisabled();
    });
  });
  
  describe('Compact Mode', () => {
    it('renders in compact mode', () => {
      const field: FieldDefinition = {
        key: 'name',
        label: 'Name',
        type: 'text',
      };
      
      const { container } = render(
        <DynamicField field={field} value="" onChange={jest.fn()} compact />
      );
      
      // Check if the input has the small size class
      const input = container.querySelector('.MuiInputBase-sizeSmall');
      expect(input).toBeInTheDocument();
    });
  });
});
