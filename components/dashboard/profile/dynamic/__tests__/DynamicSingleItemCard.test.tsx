/**
 * DynamicSingleItemCard Component Tests
 * 
 * Tests for the single-item card component used in profile sections.
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DynamicSingleItemCard } from '../DynamicSingleItemCard';
import { ProfileItem, SectionSchema } from '@/types/profile-schema.types';
import PersonIcon from '@mui/icons-material/Person';

// Mock the version store
jest.mock('@/store/versionStore', () => ({
  useVersionStore: () => ({
    loadVersionHistory: jest.fn().mockResolvedValue(undefined),
    versionCache: {},
  }),
}));

// Mock logger
jest.mock('@/lib/logger', () => ({
  error: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
}));

// Test schema for AboutMe
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const testSchema: SectionSchema<any> = {
  id: 'aboutMe',
  title: 'About Me',
  icon: PersonIcon,
  type: 'single',
  singleItemTitle: 'Your Profile',
  description: 'Your personal information',
  fields: [
    {
      key: 'name',
      label: 'First Name',
      type: 'text',
      required: true,
      gridWidth: 6,
      showInCard: true,
    },
    {
      key: 'lastName',
      label: 'Last Name',
      type: 'text',
      required: true,
      gridWidth: 6,
      showInCard: true,
    },
    {
      key: 'email',
      label: 'Email',
      type: 'email',
      gridWidth: 12,
      showInCard: true,
    },
  ],
};

// Test item
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const testItem: ProfileItem<any> = {
  version: {
    id: 'version-1',
    auth0_user_id: 'user-123',
    canonical_id: 'aboutMe-user-123',
    section_type: 'aboutMe',
    version: 1,
    parent_id: null,
    status: 'ACTIVE',
    created_by: 'USER',
    created_at: '2024-01-01T00:00:00Z',
    user_approved: true,
    user_edited: false,
    data: {
      name: 'John',
      lastName: 'Doe',
      email: 'john.doe@example.com',
    },
  },
  data: {
    name: 'John',
    lastName: 'Doe',
    email: 'john.doe@example.com',
  },
  hasDrafts: false,
  hasConflicts: false,
  versionCount: 1,
};

describe('DynamicSingleItemCard', () => {
  describe('Empty State', () => {
    it('should render empty state when item is null', () => {
      render(
        <DynamicSingleItemCard
          item={null}
          schema={testSchema}
        />
      );
      
      expect(screen.getByText('Your Profile')).toBeInTheDocument();
      expect(screen.getByText(/You haven't added your about me yet/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Add About Me/i })).toBeInTheDocument();
    });
    
    it('should enter edit mode when "Add Info" button is clicked', () => {
      render(
        <DynamicSingleItemCard
          item={null}
          schema={testSchema}
        />
      );
      
      const addButton = screen.getByRole('button', { name: /Add About Me/i });
      fireEvent.click(addButton);
      
      // Should show form fields
      expect(screen.getByLabelText('First Name')).toBeInTheDocument();
      expect(screen.getByLabelText('Last Name')).toBeInTheDocument();
      expect(screen.getByLabelText('Email')).toBeInTheDocument();
      
      // Should show Create button
      expect(screen.getByRole('button', { name: /Create/i })).toBeInTheDocument();
    });
    
    it('should call onCreate when creating new item', async () => {
      const onCreate = jest.fn().mockResolvedValue(undefined);
      
      render(
        <DynamicSingleItemCard
          item={null}
          schema={testSchema}
          onCreate={onCreate}
        />
      );
      
      // Enter edit mode
      fireEvent.click(screen.getByRole('button', { name: /Add About Me/i }));
      
      // Fill in fields
      fireEvent.change(screen.getByLabelText('First Name'), {
        target: { value: 'Jane' },
      });
      fireEvent.change(screen.getByLabelText('Last Name'), {
        target: { value: 'Smith' },
      });
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'jane@example.com' },
      });
      
      // Save
      fireEvent.click(screen.getByRole('button', { name: /Create/i }));
      
      await waitFor(() => {
        expect(onCreate).toHaveBeenCalledWith({
          name: 'Jane',
          lastName: 'Smith',
          email: 'jane@example.com',
        });
      });
    });
  });
  
  describe('View Mode', () => {
    it('should render item data in view mode', () => {
      render(
        <DynamicSingleItemCard
          item={testItem}
          schema={testSchema}
        />
      );
      
      expect(screen.getByText('Your Profile')).toBeInTheDocument();
      expect(screen.getByText('John')).toBeInTheDocument();
      expect(screen.getByText('Doe')).toBeInTheDocument();
      expect(screen.getByText('john.doe@example.com')).toBeInTheDocument();
    });
    
    it('should show Edit button in view mode', () => {
      render(
        <DynamicSingleItemCard
          item={testItem}
          schema={testSchema}
        />
      );
      
      expect(screen.getByRole('button', { name: /Edit/i })).toBeInTheDocument();
    });
    
    it('should NOT show delete button (single items cannot be deleted)', () => {
      render(
        <DynamicSingleItemCard
          item={testItem}
          schema={testSchema}
        />
      );
      
      expect(screen.queryByLabelText('Delete item')).not.toBeInTheDocument();
    });
    
    it('should show creator badge', () => {
      render(
        <DynamicSingleItemCard
          item={testItem}
          schema={testSchema}
        />
      );
      
      expect(screen.getByText('You')).toBeInTheDocument();
    });
  });
  
  describe('Edit Mode', () => {
    it('should enter edit mode when Edit button is clicked', () => {
      render(
        <DynamicSingleItemCard
          item={testItem}
          schema={testSchema}
        />
      );
      
      fireEvent.click(screen.getByRole('button', { name: /Edit/i }));
      
      // Should show form fields with current values
      expect(screen.getByDisplayValue('John')).toBeInTheDocument();
      expect(screen.getByDisplayValue('Doe')).toBeInTheDocument();
      expect(screen.getByDisplayValue('john.doe@example.com')).toBeInTheDocument();
      
      // Should show Save and Cancel buttons
      expect(screen.getByRole('button', { name: /Save/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Cancel/i })).toBeInTheDocument();
    });
    
    it('should call onUpdate when saving changes', async () => {
      const onUpdate = jest.fn().mockResolvedValue(undefined);
      
      render(
        <DynamicSingleItemCard
          item={testItem}
          schema={testSchema}
          onUpdate={onUpdate}
        />
      );
      
      // Enter edit mode
      fireEvent.click(screen.getByRole('button', { name: /Edit/i }));
      
      // Change a field
      const nameInput = screen.getByDisplayValue('John');
      fireEvent.change(nameInput, { target: { value: 'Jane' } });
      
      // Save
      fireEvent.click(screen.getByRole('button', { name: /Save/i }));
      
      await waitFor(() => {
        expect(onUpdate).toHaveBeenCalledWith({
          name: 'Jane',
          lastName: 'Doe',
          email: 'john.doe@example.com',
        });
      });
    });
    
    it('should cancel edit mode when Cancel button is clicked', () => {
      render(
        <DynamicSingleItemCard
          item={testItem}
          schema={testSchema}
        />
      );
      
      // Enter edit mode
      fireEvent.click(screen.getByRole('button', { name: /Edit/i }));
      
      // Change a field
      const nameInput = screen.getByDisplayValue('John');
      fireEvent.change(nameInput, { target: { value: 'Jane' } });
      
      // Cancel
      fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));
      
      // Should be back in view mode with original value
      expect(screen.getByText('John')).toBeInTheDocument();
      expect(screen.queryByDisplayValue('Jane')).not.toBeInTheDocument();
    });
    
    it('should validate required fields', async () => {
      render(
        <DynamicSingleItemCard
          item={testItem}
          schema={testSchema}
        />
      );
      
      // Enter edit mode
      fireEvent.click(screen.getByRole('button', { name: /Edit/i }));
      
      // Clear required field
      const nameInput = screen.getByDisplayValue('John');
      fireEvent.change(nameInput, { target: { value: '' } });
      
      // Try to save
      fireEvent.click(screen.getByRole('button', { name: /Save/i }));
      
      // Should show validation error (use getAllByText since it appears in both alert and field)
      await waitFor(() => {
        const errors = screen.getAllByText(/First Name is required/i);
        expect(errors.length).toBeGreaterThan(0);
      });
    });
  });
  
  describe('Draft State', () => {
    it('should show AI Suggested badge for agent drafts', () => {
      const draftItem: ProfileItem = {
        ...testItem,
        version: {
          ...testItem.version,
          status: 'DRAFT',
          created_by: 'AGENT',
        },
      };
      
      render(
        <DynamicSingleItemCard
          item={draftItem}
          schema={testSchema}
        />
      );
      
      expect(screen.getByText('AI Suggested')).toBeInTheDocument();
    });
    
    it('should show Unsaved badge for user drafts', () => {
      const draftItem: ProfileItem = {
        ...testItem,
        version: {
          ...testItem.version,
          status: 'DRAFT',
          created_by: 'USER',
        },
      };
      
      render(
        <DynamicSingleItemCard
          item={draftItem}
          schema={testSchema}
        />
      );
      
      expect(screen.getByText('Unsaved')).toBeInTheDocument();
    });
    
    it('should show Accept and Reject buttons for drafts', () => {
      const draftItem: ProfileItem = {
        ...testItem,
        version: {
          ...testItem.version,
          status: 'DRAFT',
          created_by: 'AGENT',
        },
      };
      
      render(
        <DynamicSingleItemCard
          item={draftItem}
          schema={testSchema}
        />
      );
      
      expect(screen.getByRole('button', { name: /Accept/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Reject/i })).toBeInTheDocument();
    });
    
    it('should call onAccept when Accept button is clicked', async () => {
      const onAccept = jest.fn().mockResolvedValue(undefined);
      const draftItem: ProfileItem = {
        ...testItem,
        version: {
          ...testItem.version,
          status: 'DRAFT',
          created_by: 'AGENT',
        },
      };
      
      render(
        <DynamicSingleItemCard
          item={draftItem}
          schema={testSchema}
          onAccept={onAccept}
        />
      );
      
      fireEvent.click(screen.getByRole('button', { name: /Accept/i }));
      
      await waitFor(() => {
        expect(onAccept).toHaveBeenCalled();
      });
    });
  });
  
  describe('Conflict State', () => {
    it('should show Conflict badge for conflict items', () => {
      const conflictItem: ProfileItem = {
        ...testItem,
        hasConflicts: true,
      };
      
      render(
        <DynamicSingleItemCard
          item={conflictItem}
          schema={testSchema}
        />
      );
      
      expect(screen.getByText('Conflict')).toBeInTheDocument();
    });
    
    it('should show Resolve Conflict button for conflict items', () => {
      const conflictItem: ProfileItem = {
        ...testItem,
        hasConflicts: true,
      };
      
      render(
        <DynamicSingleItemCard
          item={conflictItem}
          schema={testSchema}
        />
      );
      
      expect(screen.getByRole('button', { name: /Resolve Conflict/i })).toBeInTheDocument();
    });
  });
  
  describe('Loading State', () => {
    it('should disable buttons when loading', () => {
      render(
        <DynamicSingleItemCard
          item={testItem}
          schema={testSchema}
          loading={true}
        />
      );
      
      const editButton = screen.getByRole('button', { name: /Edit/i });
      expect(editButton).toBeDisabled();
    });
  });
  
  describe('Full-Width Layout', () => {
    it('should render as a single card (not in a list)', () => {
      const { container } = render(
        <DynamicSingleItemCard
          item={testItem}
          schema={testSchema}
        />
      );
      
      // Should have Card component
      const card = container.querySelector('.MuiCard-root');
      expect(card).toBeInTheDocument();
    });
  });
});
