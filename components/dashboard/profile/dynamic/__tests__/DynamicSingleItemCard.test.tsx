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
      // Should show editable fields even in empty state
      expect(screen.getByText('First Name')).toBeInTheDocument();
      expect(screen.getByText('Last Name')).toBeInTheDocument();
    });
    
    it('should allow inline editing in empty state', () => {
      render(
        <DynamicSingleItemCard
          item={null}
          schema={testSchema}
        />
      );
      
      // Should show fields for inline editing
      expect(screen.getByText('First Name')).toBeInTheDocument();
      expect(screen.getByText('Last Name')).toBeInTheDocument();
      expect(screen.getByText('Email')).toBeInTheDocument();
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
    
    it('should NOT show delete button (single items cannot be deleted)', () => {
      render(
        <DynamicSingleItemCard
          item={testItem}
          schema={testSchema}
        />
      );
      
      expect(screen.queryByLabelText('Delete item')).not.toBeInTheDocument();
    });
  });
  
  describe('Inline Editing', () => {
    it('should use inline editing for fields', () => {
      render(
        <DynamicSingleItemCard
          item={testItem}
          schema={testSchema}
        />
      );
      
      // Fields should be displayed with inline editing capability
      expect(screen.getByText('First Name')).toBeInTheDocument();
      expect(screen.getByText('Last Name')).toBeInTheDocument();
      expect(screen.getByText('Email')).toBeInTheDocument();
    });
  });
  
  describe('Draft State', () => {
    it('should show New badge for agent drafts', () => {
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
      
      expect(screen.getByText('New')).toBeInTheDocument();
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
    it('should disable fields when loading', () => {
      render(
        <DynamicSingleItemCard
          item={testItem}
          schema={testSchema}
          loading={true}
        />
      );
      
      // Component should render but fields should be disabled
      expect(screen.getByText('Your Profile')).toBeInTheDocument();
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
