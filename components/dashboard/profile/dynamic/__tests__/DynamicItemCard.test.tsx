/**
 * DynamicItemCard Component Tests
 * 
 * Tests for the universal card component for list-type profile sections.
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { Work as WorkIcon } from '@mui/icons-material';

import { DynamicItemCard } from '../DynamicItemCard';
import {
  ProfileItem,
  SectionSchema,
  ItemVersion,
} from '@/types/profile-schema.types';

// Mock the version store
const mockLoadConflicts = jest.fn().mockResolvedValue(undefined);

jest.mock('@/store/versionStore', () => ({
  useVersionStore: jest.fn((selector) => {
    const store = {
      loadVersionHistory: jest.fn().mockResolvedValue(undefined),
      versionCache: {},
      conflicts: {},
      loadConflicts: mockLoadConflicts,
      resolveConflict: jest.fn().mockResolvedValue(undefined),
    };
    return selector ? selector(store) : store;
  }),
}));

// Mock logger
jest.mock('@/lib/logger', () => ({
  __esModule: true,
  default: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

// Mock snackbar
jest.mock('@/hooks/useSnackbar', () => ({
  useSnackbar: jest.fn(() => ({
    showSnackbar: jest.fn(),
  })),
}));

const theme = createTheme();

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ThemeProvider theme={theme}>{children}</ThemeProvider>
);

// Sample schema
const experienceSchema: SectionSchema<ExperienceData> = {
  id: 'experience',
  title: 'Work Experience',
  icon: WorkIcon,
  type: 'list',
  fields: [
    {
      key: 'job_title',
      label: 'Job Title',
      type: 'text',
      required: true,
      gridWidth: 6,
      showInCard: true,
    },
    {
      key: 'company_name',
      label: 'Company',
      type: 'text',
      required: true,
      gridWidth: 6,
      showInCard: true,
    },
    {
      key: 'location',
      label: 'Location',
      type: 'text',
      gridWidth: 6,
      showInCard: true,
    },
    {
      key: 'description',
      label: 'Description',
      type: 'textarea',
      gridWidth: 12,
      showInCard: false,
    },
  ],
  cardTitle: (item: ExperienceData) => item.job_title,
  cardSubtitle: (item: ExperienceData) => item.company_name,
  cardSummary: (item: ExperienceData) => item.location || 'Remote',
};

// Sample data
type ExperienceData = {
  job_title: string;
  company_name: string;
  location: string;
  description: string;
};

const createMockVersion = (overrides?: Partial<ItemVersion<ExperienceData>>): ItemVersion<ExperienceData> => ({
  id: 'version-1',
  auth0_user_id: 'user-123',
  canonical_id: 'experience-1',
  section_type: 'experience',
  version: 1,
  parent_id: null,
  status: 'ACTIVE',
  created_by: 'USER',
  created_at: new Date().toISOString(),
  user_approved: true,
  user_edited: true,
  data: {
    job_title: 'Software Engineer',
    company_name: 'Tech Corp',
    location: 'San Francisco, CA',
    description: 'Developed software applications',
  },
  ...overrides,
});

const createMockItem = (overrides?: Partial<ProfileItem<ExperienceData>>): ProfileItem<ExperienceData> => ({
  version: createMockVersion(),
  data: {
    job_title: 'Software Engineer',
    company_name: 'Tech Corp',
    location: 'San Francisco, CA',
    description: 'Developed software applications',
  },
  hasDrafts: false,
  hasConflicts: false,
  versionCount: 1,
  ...overrides,
});

describe('DynamicItemCard', () => {
  describe('View Mode', () => {
    it('renders active item in view mode', () => {
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      // Check for card title (h3)
      expect(screen.getByRole('heading', { name: 'Software Engineer' })).toBeInTheDocument();
      expect(screen.getAllByText('Tech Corp')).toHaveLength(2); // Subtitle and field value
      expect(screen.getAllByText('San Francisco, CA')).toHaveLength(2); // Summary and field value
    });
    
    it('shows Delete button for active items', () => {
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      expect(screen.getByRole('button', { name: /delete item/i })).toBeInTheDocument();
    });
  });
  
  describe('Draft State', () => {
    it('displays New badge for agent drafts', () => {
      const item = createMockItem({
        version: createMockVersion({
          status: 'DRAFT',
          created_by: 'AGENT',
          user_approved: false,
          user_edited: false,
        }),
      });
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      expect(screen.getByText('New')).toBeInTheDocument();
    });
    
    it('displays Unsaved badge for user drafts', () => {
      const item = createMockItem({
        version: createMockVersion({
          status: 'DRAFT',
          created_by: 'USER',
          user_approved: false,
        }),
      });
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      expect(screen.getByText('Unsaved')).toBeInTheDocument();
    });
    
    it('shows Accept and Reject buttons for drafts', () => {
      const item = createMockItem({
        version: createMockVersion({
          status: 'DRAFT',
          created_by: 'AGENT',
        }),
      });
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      expect(screen.getByRole('button', { name: /accept/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /reject/i })).toBeInTheDocument();
    });
    
    it('calls onAccept when Accept button is clicked', async () => {
      const onAccept = jest.fn().mockResolvedValue(undefined);
      const item = createMockItem({
        version: createMockVersion({
          status: 'DRAFT',
          created_by: 'AGENT',
        }),
      });
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} onAccept={onAccept} />
        </TestWrapper>
      );
      
      const acceptButton = screen.getByRole('button', { name: /accept/i });
      fireEvent.click(acceptButton);
      
      await waitFor(() => {
        expect(onAccept).toHaveBeenCalled();
      });
    });
  });
  
  describe('Conflict State', () => {
    it('displays Conflict badge for conflicted items', () => {
      const item = createMockItem({
        hasConflicts: true,
      });
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      expect(screen.getByText('Conflict')).toBeInTheDocument();
    });
    
    it('shows Resolve Conflict button for conflicted items', () => {
      const item = createMockItem({
        hasConflicts: true,
      });
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      expect(screen.getByRole('button', { name: /resolve conflict/i })).toBeInTheDocument();
    });
  });
  
  describe('Inline Editing', () => {
    it('uses inline editing for fields', () => {
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      // Fields should be displayed with inline editing capability
      expect(screen.getByText('Job Title')).toBeInTheDocument();
      expect(screen.getByText('Company')).toBeInTheDocument();
      expect(screen.getByText('Location')).toBeInTheDocument();
    });
  });
  
  describe('Delete Functionality', () => {
    it('shows confirmation dialog before deleting', async () => {
      const onDelete = jest.fn().mockResolvedValue(undefined);
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} onDelete={onDelete} />
        </TestWrapper>
      );
      
      const deleteButton = screen.getByRole('button', { name: /delete item/i });
      fireEvent.click(deleteButton);
      
      // Should show confirmation dialog
      await waitFor(() => {
        expect(screen.getByText('Delete Item')).toBeInTheDocument();
      });
      
      expect(onDelete).not.toHaveBeenCalled();
    });
    
    it('calls onDelete when confirmed', async () => {
      const onDelete = jest.fn().mockResolvedValue(undefined);
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} onDelete={onDelete} />
        </TestWrapper>
      );
      
      const deleteButton = screen.getByRole('button', { name: /delete item/i });
      fireEvent.click(deleteButton);
      
      // Wait for dialog and confirm
      await waitFor(() => {
        expect(screen.getByText('Delete Item')).toBeInTheDocument();
      });
      
      const confirmButton = screen.getByRole('button', { name: /confirm/i });
      fireEvent.click(confirmButton);
      
      await waitFor(() => {
        expect(onDelete).toHaveBeenCalled();
      });
    });
  });
  
  describe('Styling', () => {
    it('applies draft styling for agent drafts', () => {
      const item = createMockItem({
        version: createMockVersion({
          status: 'DRAFT',
          created_by: 'AGENT',
        }),
      });
      
      const { container } = render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      const card = container.querySelector('.MuiCard-root');
      expect(card).toHaveStyle({ borderColor: expect.any(String) });
    });
    
    it('applies conflict styling for conflicted items', () => {
      const item = createMockItem({
        hasConflicts: true,
      });
      
      const { container } = render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      const card = container.querySelector('.MuiCard-root');
      expect(card).toHaveStyle({ borderColor: expect.any(String) });
    });
  });
  
  describe('Loading State', () => {
    it('disables buttons when loading', () => {
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} loading />
        </TestWrapper>
      );
      
      const deleteButton = screen.getByRole('button', { name: /delete item/i });
      expect(deleteButton).toBeDisabled();
    });
  });
  
  describe('Error Handling', () => {
    it('displays error message when delete fails', async () => {
      const onDelete = jest.fn().mockRejectedValue(new Error('Network error'));
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} onDelete={onDelete} />
        </TestWrapper>
      );
      
      // Click delete
      const deleteButton = screen.getByRole('button', { name: /delete item/i });
      fireEvent.click(deleteButton);
      
      // Confirm deletion
      await waitFor(() => {
        expect(screen.getByText('Delete Item')).toBeInTheDocument();
      });
      
      const confirmButton = screen.getByRole('button', { name: /confirm/i });
      fireEvent.click(confirmButton);
      
      // Should show error
      await waitFor(() => {
        expect(screen.getByText(/network error/i)).toBeInTheDocument();
      });
    });
  });
});
