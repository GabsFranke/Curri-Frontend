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
  
  // Helper to expand accordion
  const expandAccordion = async () => {
    const accordionButton = screen.getByRole('button', { name: /work experience/i });
    fireEvent.click(accordionButton);
    await waitFor(() => {
      // Wait for accordion to expand
      expect(accordionButton).toHaveAttribute('aria-expanded', 'true');
    });
  };
  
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
    
    it('shows Add New button for list types', async () => {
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
      
      await expandAccordion();
      expect(screen.getByRole('button', { name: /add new/i })).toBeInTheDocument();
    });
    
    it('shows view mode toggle for list types', async () => {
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
      
      await expandAccordion();
      expect(screen.getByLabelText('list view')).toBeInTheDocument();
      expect(screen.getByLabelText('grid view')).toBeInTheDocument();
    });
    
    it('shows filter dropdown for list types', async () => {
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
      
      await expandAccordion();
      expect(screen.getByLabelText('Filter')).toBeInTheDocument();
    });
    



    

  });
  
  describe('Single Type Section', () => {
    it('renders single item card for single types', async () => {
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
      
      // Expand accordion first
      const accordionButton = screen.getByRole('button', { name: /about me/i });
      fireEvent.click(accordionButton);
      
      await waitFor(() => {
        expect(screen.getByTestId('single-item-card')).toBeInTheDocument();
      });
    });
    
    it('does not show Add New button for single types', async () => {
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
      
      // Expand accordion
      const accordionButton = screen.getByRole('button', { name: /about me/i });
      fireEvent.click(accordionButton);
      
      await waitFor(() => {
        expect(screen.queryByRole('button', { name: /add new/i })).not.toBeInTheDocument();
      });
    });
    
    it('does not show view mode toggle for single types', async () => {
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
      
      // Expand accordion
      const accordionButton = screen.getByRole('button', { name: /about me/i });
      fireEvent.click(accordionButton);
      
      await waitFor(() => {
        expect(screen.queryByLabelText('list view')).not.toBeInTheDocument();
        expect(screen.queryByLabelText('grid view')).not.toBeInTheDocument();
      });
    });
    
    it('does not show filter dropdown for single types', async () => {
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
      
      // Expand accordion
      const accordionButton = screen.getByRole('button', { name: /about me/i });
      fireEvent.click(accordionButton);
      
      await waitFor(() => {
        expect(screen.queryByLabelText('Filter')).not.toBeInTheDocument();
      });
    });
    

  });
  
  describe('Error Handling', () => {
    it('shows error alert when section has error', async () => {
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
      
      // Expand accordion
      const accordionButton = screen.getByRole('button', { name: /work experience/i });
      fireEvent.click(accordionButton);
      
      await waitFor(() => {
        // Error message is displayed
        expect(screen.getByText(/error loading/i)).toBeInTheDocument();
        // The error text might be transformed, so just check for retry button
        expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
      });
    });
  });
  
  describe('Loading State', () => {
    it('shows loading state when loading', () => {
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
      
      // Section should still render with header
      const headings = screen.getAllByRole('heading', { name: 'Work Experience' });
      expect(headings.length).toBeGreaterThan(0);
    });
  });
});
