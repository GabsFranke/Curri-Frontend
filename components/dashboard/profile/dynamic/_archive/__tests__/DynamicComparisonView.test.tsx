/**
 * Tests for DynamicComparisonView Component
 * 
 * Tests the inline diff comparison functionality
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { DynamicComparisonView } from '../DynamicComparisonView';
import { ItemVersion, FieldDefinition } from '@/types/profile-schema.types';

// Mock user settings store
jest.mock('@/store/userSettingsStore', () => ({
  useUserSettingsStore: jest.fn(() => ({
    advancedMode: false,
  })),
}));

const theme = createTheme();

const mockFields: FieldDefinition[] = [
  {
    key: 'job_title',
    label: 'Job Title',
    type: 'text',
    required: true,
    showInComparison: true,
  },
  {
    key: 'company_name',
    label: 'Company',
    type: 'text',
    required: true,
    showInComparison: true,
  },
];

const mockVersions: ItemVersion<Record<string, unknown>>[] = [
  {
    id: 'v1',
    auth0_user_id: 'user123',
    canonical_id: 'exp-1',
    section_type: 'EXPERIENCE',
    version: 1,
    parent_id: null,
    status: 'ACTIVE',
    created_by: 'USER',
    created_at: '2024-01-01T10:00:00Z',
    user_approved: true,
    user_edited: true,
    data: {
      job_title: 'Software Developer',
      company_name: 'Acme Corp',
    },
  },
  {
    id: 'v2',
    auth0_user_id: 'user123',
    canonical_id: 'exp-1',
    section_type: 'EXPERIENCE',
    version: 2,
    parent_id: 'v1',
    status: 'DRAFT',
    created_by: 'AGENT',
    created_at: '2024-01-02T10:00:00Z',
    user_approved: false,
    user_edited: false,
    data: {
      job_title: 'Senior Software Developer',
      company_name: 'Acme Corp',
    },
  },
];

describe('DynamicComparisonView', () => {
  const renderComponent = (props: Partial<React.ComponentProps<typeof DynamicComparisonView>> = {}) => {
    return render(
      <ThemeProvider theme={theme}>
        <DynamicComparisonView
          versions={mockVersions}
          fields={mockFields}
          {...props}
        />
      </ThemeProvider>
    );
  };

  describe('Rendering', () => {
    it('renders comparison view', () => {
      renderComponent();
      
      // Should show field labels
      expect(screen.getByText('Job Title')).toBeInTheDocument();
    });

    it('shows message when less than 2 versions available', () => {
      renderComponent({ versions: [mockVersions[0]] });
      
      expect(screen.getByText('At least two versions are required for comparison.')).toBeInTheDocument();
    });

    it('renders changed fields', () => {
      renderComponent();
      
      // Should show the changed field
      expect(screen.getByText('Job Title')).toBeInTheDocument();
    });
  });

  describe('Field Changes', () => {
    it('displays old and new values', () => {
      renderComponent();
      
      // Should show both values
      expect(screen.getByText('Software Developer')).toBeInTheDocument();
      expect(screen.getByText('Senior Software Developer')).toBeInTheDocument();
    });

    it('shows Accept and Discard buttons for changed fields', () => {
      renderComponent();
      
      // Should have action buttons
      const acceptButtons = screen.getAllByText('Accept');
      const discardButtons = screen.getAllByText('Discard');
      
      expect(acceptButtons.length).toBeGreaterThan(0);
      expect(discardButtons.length).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    it('handles empty versions array', () => {
      renderComponent({ versions: [] });
      
      expect(screen.getByText('At least two versions are required for comparison.')).toBeInTheDocument();
    });
  });
});
