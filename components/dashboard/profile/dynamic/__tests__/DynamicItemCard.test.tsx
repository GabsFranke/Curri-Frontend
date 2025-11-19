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
jest.mock('@/store/versionStore', () => ({
  useVersionStore: jest.fn(() => ({
    loadVersionHistory: jest.fn().mockResolvedValue(undefined),
    versionCache: {},
    conflicts: {},
    loadConflicts: jest.fn().mockResolvedValue(undefined),
    resolveConflict: jest.fn().mockResolvedValue(undefined),
  })),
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
    
    it('displays creator badge', () => {
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      expect(screen.getByText('You')).toBeInTheDocument();
    });
    
    it('shows Edit and Delete buttons for active items', () => {
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /delete item/i })).toBeInTheDocument();
    });
  });
  
  describe('Draft State', () => {
    it('displays AI Suggested badge for agent drafts', () => {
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
      
      expect(screen.getByText('AI Suggested')).toBeInTheDocument();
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
  
  describe('Edit Mode', () => {
    it('switches to edit mode when Edit button is clicked', () => {
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      const editButton = screen.getByRole('button', { name: /edit/i });
      fireEvent.click(editButton);
      
      // Should show Save and Cancel buttons
      expect(screen.getByRole('button', { name: /save/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    });
    
    it('renders editable fields in edit mode', () => {
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      const editButton = screen.getByRole('button', { name: /edit/i });
      fireEvent.click(editButton);
      
      // Should render input fields
      expect(screen.getByLabelText(/job title/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/company/i)).toBeInTheDocument();
    });
    
    it('cancels edit mode when Cancel button is clicked', () => {
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} />
        </TestWrapper>
      );
      
      // Enter edit mode
      const editButton = screen.getByRole('button', { name: /edit/i });
      fireEvent.click(editButton);
      
      // Cancel edit
      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      fireEvent.click(cancelButton);
      
      // Should be back in view mode
      expect(screen.getByRole('button', { name: /edit/i })).toBeInTheDocument();
    });
    
    it('validates required fields before saving', async () => {
      const onUpdate = jest.fn().mockResolvedValue(undefined);
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} onUpdate={onUpdate} />
        </TestWrapper>
      );
      
      // Enter edit mode
      const editButton = screen.getByRole('button', { name: /edit/i });
      fireEvent.click(editButton);
      
      // Clear required field
      const jobTitleInput = screen.getByLabelText(/job title/i);
      fireEvent.change(jobTitleInput, { target: { value: '' } });
      
      // Try to save
      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);
      
      // Should show validation error (appears in both alert and field helper text)
      await waitFor(() => {
        expect(screen.getAllByText(/job title is required/i).length).toBeGreaterThan(0);
      });
      
      // Should not call onUpdate
      expect(onUpdate).not.toHaveBeenCalled();
    });
    
    it('calls onUpdate with edited data when saved', async () => {
      const onUpdate = jest.fn().mockResolvedValue(undefined);
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} onUpdate={onUpdate} />
        </TestWrapper>
      );
      
      // Enter edit mode
      const editButton = screen.getByRole('button', { name: /edit/i });
      fireEvent.click(editButton);
      
      // Edit field
      const jobTitleInput = screen.getByLabelText(/job title/i);
      fireEvent.change(jobTitleInput, { target: { value: 'Senior Software Engineer' } });
      
      // Save
      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);
      
      await waitFor(() => {
        expect(onUpdate).toHaveBeenCalledWith(
          expect.objectContaining({
            job_title: 'Senior Software Engineer',
          })
        );
      });
    });
  });
  
  describe('Delete Functionality', () => {
    it('shows confirmation dialog before deleting', () => {
      const onDelete = jest.fn().mockResolvedValue(undefined);
      const item = createMockItem();
      
      // Mock window.confirm
      const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(false);
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} onDelete={onDelete} />
        </TestWrapper>
      );
      
      const deleteButton = screen.getByRole('button', { name: /delete item/i });
      fireEvent.click(deleteButton);
      
      expect(confirmSpy).toHaveBeenCalled();
      expect(onDelete).not.toHaveBeenCalled();
      
      confirmSpy.mockRestore();
    });
    
    it('calls onDelete when confirmed', async () => {
      const onDelete = jest.fn().mockResolvedValue(undefined);
      const item = createMockItem();
      
      // Mock window.confirm
      const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} onDelete={onDelete} />
        </TestWrapper>
      );
      
      const deleteButton = screen.getByRole('button', { name: /delete item/i });
      fireEvent.click(deleteButton);
      
      await waitFor(() => {
        expect(onDelete).toHaveBeenCalled();
      });
      
      confirmSpy.mockRestore();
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
      
      const editButton = screen.getByRole('button', { name: /edit/i });
      expect(editButton).toBeDisabled();
    });
  });
  
  describe('Error Handling', () => {
    it('displays error message when save fails', async () => {
      const onUpdate = jest.fn().mockRejectedValue(new Error('Network error'));
      const item = createMockItem();
      
      render(
        <TestWrapper>
          <DynamicItemCard item={item} schema={experienceSchema} onUpdate={onUpdate} />
        </TestWrapper>
      );
      
      // Enter edit mode
      const editButton = screen.getByRole('button', { name: /edit/i });
      fireEvent.click(editButton);
      
      // Try to save
      const saveButton = screen.getByRole('button', { name: /save/i });
      fireEvent.click(saveButton);
      
      await waitFor(() => {
        const errorAlert = screen.getByRole('alert');
        expect(errorAlert).toHaveTextContent(/network error/i);
      });
    });
  });
});
