/**
 * DynamicSection Component Tests
 * 
 * Tests for the DynamicSection component covering:
 * - Single vs list type rendering
 * - Section header with controls
 * - Draft banner and bulk actions
 * - Empty states
 * - Filter and view mode controls
 * - Item rendering
 */

import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { DynamicSection } from '../DynamicSection';
import { useVersionStore } from '@/store/versionStore';
import { experienceSchema, aboutMeSchema } from '@/config/schemas';
import { ProfileItem, ItemVersion, SectionSchema } from '@/types/profile-schema.types';

// Mock the version store
jest.mock('@/store/versionStore');

// Mock logger
jest.mock('@/lib/logger', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

// Mock child components
jest.mock('../DynamicItemCard', () => ({
  DynamicItemCard: ({ item, schema }: { item: ProfileItem<Record<string, unknown>>; schema: { cardTitle: (data: Record<string, unknown>) => string } }) => (
    <div data-testid={`item-card-${item.version.id}`}>
      {schema.cardTitle(item.data)}
    </div>
  ),
}));

jest.mock('../DynamicSingleItemCard', () => ({
  DynamicSingleItemCard: ({ item, schema }: { item: ProfileItem<Record<string, unknown>> | null; schema: { title: string } }) => (
    <div data-testid="single-item-card">
      {item ? schema.title : 'Empty'}
    </div>
  ),
}));

describe('DynamicSection', () => {
  const mockLoadSection = jest.fn().mockResolvedValue(undefined);
  const mockCreateItem = jest.fn().mockResolvedValue({});
  const mockUpdateItem = jest.fn().mockResolvedValue({});
  const mockDeleteItem = jest.fn().mockResolvedValue(undefined);
  const mockAcceptDraft = jest.fn().mockResolvedValue({});
  const mockRejectDraft = jest.fn().mockResolvedValue(undefined);
  const mockAcceptAllDrafts = jest.fn().mockResolvedValue(undefined);
  const mockRejectAllDrafts = jest.fn().mockResolvedValue(undefined);
  const mockClearSectionError = jest.fn();
  
  const mockVersionStore = {
    sections: {},
    loadSection: mockLoadSection,
    createItem: mockCreateItem,
    updateItem: mockUpdateItem,
    deleteItem: mockDeleteItem,
    acceptDraft: mockAcceptDraft,
    rejectDraft: mockRejectDraft,
    acceptAllDrafts: mockAcceptAllDrafts,
    rejectAllDrafts: mockRejectAllDrafts,
    clearSectionError: mockClearSectionError,
    versionCache: {},
    conflicts: {},
    loadVersionHistory: jest.fn().mockResolvedValue(undefined),
    loadBulkVersionHistory: jest.fn().mockResolvedValue(undefined),
    loadConflicts: jest.fn().mockResolvedValue(undefined),
    resolveConflict: jest.fn().mockResolvedValue(undefined),
  };
  
  beforeEach(() => {
    jest.clearAllMocks();
    mockLoadSection.mockResolvedValue(undefined);
    mockCreateItem.mockResolvedValue({});
    mockUpdateItem.mockResolvedValue({});
    mockDeleteItem.mockResolvedValue(undefined);
    mockAcceptDraft.mockResolvedValue({});
    mockRejectDraft.mockResolvedValue(undefined);
    mockAcceptAllDrafts.mockResolvedValue({ successCount: 0, failureCount: 0, errors: [] });
    mockRejectAllDrafts.mockResolvedValue({ successCount: 0, failureCount: 0, errors: [] });
    
    // Reset sections
    mockVersionStore.sections = {};
    
    // Make sure the mock returns the mockVersionStore object
    (useVersionStore as unknown as jest.Mock).mockImplementation(() => mockVersionStore);
  });
  
  // Helper to create mock items
   
  const createMockItem = (
    id: string,
    data: Record<string, unknown>,
    status: 'ACTIVE' | 'DRAFT' = 'ACTIVE',
    hasConflicts = false
  ): ProfileItem<Record<string, unknown>> => ({
    version: {
      id,
      canonical_id: `canonical-${id}`,
      version: 1,
      status,
      created_by: 'USER',
      created_at: new Date().toISOString(),
      user_approved: true,
      user_edited: true,
      data,
    } as ItemVersion<Record<string, unknown>>,
    data,
    hasDrafts: false,
    hasConflicts,
    versionCount: 1,
  });
  
  describe('List Type Section', () => {
    it('renders section header with title and icon', () => {
      mockVersionStore.sections = {
        experience: {
          active: [],
          drafts: [],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      const headings = screen.getAllByRole('heading', { name: 'Work Experience' });
      expect(headings.length).toBeGreaterThan(0);
    });
    
    it('shows Add New button for list types', () => {
      mockVersionStore.sections = {
        experience: {
          active: [],
          drafts: [],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      expect(screen.getByRole('button', { name: /add new/i })).toBeInTheDocument();
    });
    
    it('shows view mode toggle for list types', () => {
      mockVersionStore.sections = {
        experience: {
          active: [],
          drafts: [],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      expect(screen.getByLabelText('list view')).toBeInTheDocument();
      expect(screen.getByLabelText('grid view')).toBeInTheDocument();
    });
    
    it('shows filter dropdown for list types', () => {
      mockVersionStore.sections = {
        experience: {
          active: [createMockItem('1', { job_title: 'Developer' })],
          drafts: [createMockItem('2', { job_title: 'Engineer' }, 'DRAFT')],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      expect(screen.getByLabelText('Filter')).toBeInTheDocument();
    });
    
    it('renders active items', () => {
      const activeItem = createMockItem('1', { job_title: 'Senior Developer' });
      
      mockVersionStore.sections = {
        experience: {
          active: [activeItem],
          drafts: [],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      expect(screen.getByTestId('item-card-1')).toBeInTheDocument();
      expect(screen.getByText('Senior Developer')).toBeInTheDocument();
    });
    
    it('renders draft items', () => {
      const draftItem = createMockItem('2', { job_title: 'Lead Engineer' }, 'DRAFT');
      
      mockVersionStore.sections = {
        experience: {
          active: [],
          drafts: [draftItem],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      expect(screen.getByTestId('item-card-2')).toBeInTheDocument();
      expect(screen.getByText('Lead Engineer')).toBeInTheDocument();
    });
    
    it('shows draft banner when drafts exist', () => {
      const draftItem = createMockItem('2', { job_title: 'Engineer' }, 'DRAFT');
      
      mockVersionStore.sections = {
        experience: {
          active: [],
          drafts: [draftItem],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      expect(screen.getByText(/1 item pending review/i)).toBeInTheDocument();
    });
    
    it('shows Accept All and Reject All buttons in draft banner', () => {
      const draftItem = createMockItem('2', { job_title: 'Engineer' }, 'DRAFT');
      
      mockVersionStore.sections = {
        experience: {
          active: [],
          drafts: [draftItem],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      expect(screen.getByRole('button', { name: /accept all/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /reject all/i })).toBeInTheDocument();
    });
    
    it('calls acceptAllDrafts when Accept All is clicked', async () => {
      const draftItem = createMockItem('2', { job_title: 'Engineer' }, 'DRAFT');
      
      mockVersionStore.sections = {
        experience: {
          active: [],
          drafts: [draftItem],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      // Click Accept All button to open dialog
      const acceptAllButton = screen.getByRole('button', { name: /accept all/i });
      fireEvent.click(acceptAllButton);
      
      // Wait for dialog to appear and find the confirm button (also labeled "Accept All")
      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument();
      });
      
      // There will be two "Accept All" buttons - one in the banner and one in the dialog
      const acceptButtons = screen.getAllByRole('button', { name: /accept all/i });
      const dialogConfirmButton = acceptButtons[acceptButtons.length - 1]; // Get the last one (in dialog)
      fireEvent.click(dialogConfirmButton);
      
      await waitFor(() => {
        expect(mockAcceptAllDrafts).toHaveBeenCalledWith('experience', expect.any(Function));
      });
    });
    
    it('calls rejectAllDrafts when Reject All is clicked', async () => {
      const draftItem = createMockItem('2', { job_title: 'Engineer' }, 'DRAFT');
      
      mockVersionStore.sections = {
        experience: {
          active: [],
          drafts: [draftItem],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      // Click Reject All button to open dialog
      const rejectAllButton = screen.getByRole('button', { name: /reject all/i });
      fireEvent.click(rejectAllButton);
      
      // Wait for dialog to appear and find the confirm button (also labeled "Reject All")
      await waitFor(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument();
      });
      
      // There will be two "Reject All" buttons - one in the banner and one in the dialog
      const rejectButtons = screen.getAllByRole('button', { name: /reject all/i });
      const dialogConfirmButton = rejectButtons[rejectButtons.length - 1]; // Get the last one (in dialog)
      fireEvent.click(dialogConfirmButton);
      
      await waitFor(() => {
        expect(mockRejectAllDrafts).toHaveBeenCalledWith('experience', expect.any(Function));
      });
    });
    
    it('filters items by active', async () => {
      const activeItem = createMockItem('1', { job_title: 'Developer' });
      const draftItem = createMockItem('2', { job_title: 'Engineer' }, 'DRAFT');
      
      mockVersionStore.sections = {
        experience: {
          active: [activeItem],
          drafts: [draftItem],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      // Initially shows both
      expect(screen.getByTestId('item-card-1')).toBeInTheDocument();
      expect(screen.getByTestId('item-card-2')).toBeInTheDocument();
      
      // Filter by active
      const filterSelect = screen.getByLabelText('Filter');
      fireEvent.mouseDown(filterSelect);
      
      const activeOption = await screen.findByRole('option', { name: /active \(1\)/i });
      fireEvent.click(activeOption);
      
      // Should only show active item
      await waitFor(() => {
        expect(screen.getByTestId('item-card-1')).toBeInTheDocument();
        expect(screen.queryByTestId('item-card-2')).not.toBeInTheDocument();
      });
    });
    
    it('shows empty state when no items', () => {
      mockVersionStore.sections = {
        experience: {
          active: [],
          drafts: [],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      expect(screen.getByText(/no work experience found/i)).toBeInTheDocument();
    });
    
    it('loads section on mount if not loaded', () => {
      mockVersionStore.sections = {};
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      expect(mockLoadSection).toHaveBeenCalledWith('experience', true);
    });
  });
  
  describe('Single Type Section', () => {
    it('renders single item card for single types', () => {
      const singleItem = createMockItem('1', { name: 'John', lastName: 'Doe' });
      
      mockVersionStore.sections = {
        aboutMe: {
          active: [singleItem],
          drafts: [],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection<Record<string, unknown>>
          schema={aboutMeSchema as unknown as SectionSchema<Record<string, unknown>>}
          sectionType="aboutMe"
        />
      );
      
      expect(screen.getByTestId('single-item-card')).toBeInTheDocument();
    });
    
    it('does not show Add New button for single types', () => {
      mockVersionStore.sections = {
        aboutMe: {
          active: [],
          drafts: [],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection<Record<string, unknown>>
          schema={aboutMeSchema as unknown as SectionSchema<Record<string, unknown>>}
          sectionType="aboutMe"
        />
      );
      
      expect(screen.queryByRole('button', { name: /add new/i })).not.toBeInTheDocument();
    });
    
    it('does not show view mode toggle for single types', () => {
      mockVersionStore.sections = {
        aboutMe: {
          active: [],
          drafts: [],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection<Record<string, unknown>>
          schema={aboutMeSchema as unknown as SectionSchema<Record<string, unknown>>}
          sectionType="aboutMe"
        />
      );
      
      expect(screen.queryByLabelText('list view')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('grid view')).not.toBeInTheDocument();
    });
    
    it('does not show filter dropdown for single types', () => {
      mockVersionStore.sections = {
        aboutMe: {
          active: [],
          drafts: [],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection<Record<string, unknown>>
          schema={aboutMeSchema as unknown as SectionSchema<Record<string, unknown>>}
          sectionType="aboutMe"
        />
      );
      
      expect(screen.queryByLabelText('Filter')).not.toBeInTheDocument();
    });
    
    it('shows draft banner for single type with draft', () => {
      const draftItem = createMockItem('1', { name: 'John', lastName: 'Doe' }, 'DRAFT');
      
      mockVersionStore.sections = {
        aboutMe: {
          active: [],
          drafts: [draftItem],
          loading: false,
          error: null,
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection<Record<string, unknown>>
          schema={aboutMeSchema as unknown as SectionSchema<Record<string, unknown>>}
          sectionType="aboutMe"
        />
      );
      
      expect(screen.getByText(/1 item pending review/i)).toBeInTheDocument();
    });
  });
  
  describe('Error Handling', () => {
    it('shows error alert when section has error', () => {
      mockVersionStore.sections = {
        experience: {
          active: [],
          drafts: [],
          loading: false,
          error: 'Failed to load data',
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      expect(screen.getByText(/error loading work experience/i)).toBeInTheDocument();
      expect(screen.getByText('Failed to load data')).toBeInTheDocument();
    });
    
    it('clears error when close button is clicked', async () => {
      mockVersionStore.sections = {
        experience: {
          active: [],
          drafts: [],
          loading: false,
          error: 'Failed to load data',
          lastLoaded: Date.now(),
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      const closeButton = screen.getByRole('button', { name: /close/i });
      fireEvent.click(closeButton);
      
      expect(mockClearSectionError).toHaveBeenCalledWith('experience');
    });
  });
  
  describe('Loading State', () => {
    it('shows loading spinner when loading', () => {
      mockVersionStore.sections = {
        experience: {
          active: [],
          drafts: [],
          loading: true,
          error: null,
          lastLoaded: null,
        },
      };
      
      render(
        <DynamicSection
          schema={experienceSchema}
          sectionType="experience"
        />
      );
      
      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });
  });
});
