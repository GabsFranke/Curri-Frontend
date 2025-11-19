/**
 * ConflictResolutionDialog Component Tests
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { ConflictResolutionDialog } from '../ConflictResolutionDialog';
import { ItemVersion, SectionSchema } from '@/types/profile-schema.types';

// Mock logger
jest.mock('@/lib/logger', () => ({
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
}));

describe('ConflictResolutionDialog', () => {
  const mockSchema: SectionSchema = {
    id: 'experience',
    title: 'Work Experience',
    icon: () => null,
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
    ],
    cardTitle: (item: unknown) => (item as { job_title: string }).job_title,
    cardSubtitle: (item: unknown) => (item as { company_name: string }).company_name,
    cardSummary: (item: unknown) => (item as { location: string }).location,
  };
  
  const mockActiveVersion: ItemVersion<Record<string, unknown>> = {
    id: 'active-1',
    auth0_user_id: 'user-123',
    canonical_id: 'exp-1',
    section_type: 'EXPERIENCE',
    version: 1,
    parent_id: null,
    status: 'ACTIVE',
    created_by: 'USER',
    created_at: '2024-01-01T00:00:00Z',
    user_approved: true,
    user_edited: true,
    data: {
      job_title: 'Software Engineer',
      company_name: 'Tech Corp',
      location: 'San Francisco, CA',
    },
  };
  
  const mockConflictingVersions: ItemVersion<Record<string, unknown>>[] = [
    {
      id: 'draft-1',
      auth0_user_id: 'user-123',
      canonical_id: 'exp-1',
      section_type: 'EXPERIENCE',
      version: 2,
      parent_id: 'active-1',
      status: 'DRAFT',
      created_by: 'USER',
      created_at: '2024-01-02T00:00:00Z',
      user_approved: false,
      user_edited: true,
      data: {
        job_title: 'Senior Software Engineer',
        company_name: 'Tech Corp',
        location: 'San Francisco, CA',
      },
    },
    {
      id: 'draft-2',
      auth0_user_id: 'user-123',
      canonical_id: 'exp-1',
      section_type: 'EXPERIENCE',
      version: 3,
      parent_id: 'active-1',
      status: 'DRAFT',
      created_by: 'AGENT',
      created_at: '2024-01-03T00:00:00Z',
      user_approved: false,
      user_edited: false,
      data: {
        job_title: 'Lead Software Engineer',
        company_name: 'Tech Corp',
        location: 'Remote',
      },
    },
  ];
  
  const mockOnClose = jest.fn();
  const mockOnResolve = jest.fn();
  
  beforeEach(() => {
    jest.clearAllMocks();
  });
  
  it('renders dialog with conflict warning', () => {
    render(
      <ConflictResolutionDialog
        open={true}
        onClose={mockOnClose}
        canonicalId="exp-1"
        activeVersion={mockActiveVersion}
        conflictingVersions={mockConflictingVersions}
        schema={mockSchema}
        onResolve={mockOnResolve}
      />
    );
    
    expect(screen.getByText('Resolve Conflict')).toBeInTheDocument();
    expect(screen.getByText(/Multiple versions exist for this item/)).toBeInTheDocument();
  });
  
  it('displays active version for reference', () => {
    render(
      <ConflictResolutionDialog
        open={true}
        onClose={mockOnClose}
        canonicalId="exp-1"
        activeVersion={mockActiveVersion}
        conflictingVersions={mockConflictingVersions}
        schema={mockSchema}
        onResolve={mockOnResolve}
      />
    );
    
    expect(screen.getByText('Current Active Version (for reference)')).toBeInTheDocument();
    expect(screen.getByText('Software Engineer')).toBeInTheDocument();
  });
  
  it('displays all conflicting versions', () => {
    render(
      <ConflictResolutionDialog
        open={true}
        onClose={mockOnClose}
        canonicalId="exp-1"
        activeVersion={mockActiveVersion}
        conflictingVersions={mockConflictingVersions}
        schema={mockSchema}
        onResolve={mockOnResolve}
      />
    );
    
    expect(screen.getByText('Conflicting Versions (2)')).toBeInTheDocument();
    // Use getAllByText since the titles appear in both the card header and field view
    expect(screen.getAllByText('Senior Software Engineer').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Lead Software Engineer').length).toBeGreaterThan(0);
  });
  
  it('auto-selects first conflicting version', () => {
    render(
      <ConflictResolutionDialog
        open={true}
        onClose={mockOnClose}
        canonicalId="exp-1"
        activeVersion={mockActiveVersion}
        conflictingVersions={mockConflictingVersions}
        schema={mockSchema}
        onResolve={mockOnResolve}
      />
    );
    
    const radioButtons = screen.getAllByRole('radio');
    expect(radioButtons[0]).toBeChecked();
  });
  
  it('allows selecting a different version', () => {
    render(
      <ConflictResolutionDialog
        open={true}
        onClose={mockOnClose}
        canonicalId="exp-1"
        activeVersion={mockActiveVersion}
        conflictingVersions={mockConflictingVersions}
        schema={mockSchema}
        onResolve={mockOnResolve}
      />
    );
    
    const radioButtons = screen.getAllByRole('radio');
    fireEvent.click(radioButtons[1]);
    
    expect(radioButtons[1]).toBeChecked();
  });
  
  it('calls onResolve with selected version when resolved', async () => {
    mockOnResolve.mockResolvedValue(undefined);
    
    render(
      <ConflictResolutionDialog
        open={true}
        onClose={mockOnClose}
        canonicalId="exp-1"
        activeVersion={mockActiveVersion}
        conflictingVersions={mockConflictingVersions}
        schema={mockSchema}
        onResolve={mockOnResolve}
      />
    );
    
    const resolveButton = screen.getByRole('button', { name: /Keep Selected Version/i });
    fireEvent.click(resolveButton);
    
    await waitFor(() => {
      expect(mockOnResolve).toHaveBeenCalledWith('draft-1');
    });
  });
  
  it('closes dialog after successful resolution', async () => {
    mockOnResolve.mockResolvedValue(undefined);
    
    render(
      <ConflictResolutionDialog
        open={true}
        onClose={mockOnClose}
        canonicalId="exp-1"
        activeVersion={mockActiveVersion}
        conflictingVersions={mockConflictingVersions}
        schema={mockSchema}
        onResolve={mockOnResolve}
      />
    );
    
    const resolveButton = screen.getByRole('button', { name: /Keep Selected Version/i });
    fireEvent.click(resolveButton);
    
    await waitFor(() => {
      expect(mockOnClose).toHaveBeenCalled();
    });
  });
  
  it('displays error when resolution fails', async () => {
    mockOnResolve.mockRejectedValue(new Error('Resolution failed'));
    
    render(
      <ConflictResolutionDialog
        open={true}
        onClose={mockOnClose}
        canonicalId="exp-1"
        activeVersion={mockActiveVersion}
        conflictingVersions={mockConflictingVersions}
        schema={mockSchema}
        onResolve={mockOnResolve}
      />
    );
    
    const resolveButton = screen.getByRole('button', { name: /Keep Selected Version/i });
    fireEvent.click(resolveButton);
    
    await waitFor(() => {
      expect(screen.getByText('Resolution failed')).toBeInTheDocument();
    });
  });
  
  it('disables buttons while resolving', async () => {
    mockOnResolve.mockImplementation(() => new Promise(resolve => setTimeout(resolve, 1000)));
    
    render(
      <ConflictResolutionDialog
        open={true}
        onClose={mockOnClose}
        canonicalId="exp-1"
        activeVersion={mockActiveVersion}
        conflictingVersions={mockConflictingVersions}
        schema={mockSchema}
        onResolve={mockOnResolve}
        resolving={true}
      />
    );
    
    const resolveButton = screen.getByRole('button', { name: /Resolving/i });
    const cancelButton = screen.getByRole('button', { name: /Cancel/i });
    
    expect(resolveButton).toBeDisabled();
    expect(cancelButton).toBeDisabled();
  });
  
  it('calls onClose when cancel is clicked', () => {
    render(
      <ConflictResolutionDialog
        open={true}
        onClose={mockOnClose}
        canonicalId="exp-1"
        activeVersion={mockActiveVersion}
        conflictingVersions={mockConflictingVersions}
        schema={mockSchema}
        onResolve={mockOnResolve}
      />
    );
    
    const cancelButton = screen.getByRole('button', { name: /Cancel/i });
    fireEvent.click(cancelButton);
    
    expect(mockOnClose).toHaveBeenCalled();
  });
  
  it('displays creator badges correctly', () => {
    render(
      <ConflictResolutionDialog
        open={true}
        onClose={mockOnClose}
        canonicalId="exp-1"
        activeVersion={mockActiveVersion}
        conflictingVersions={mockConflictingVersions}
        schema={mockSchema}
        onResolve={mockOnResolve}
      />
    );
    
    // Should show "You" badge for user-created versions (active + draft-1)
    expect(screen.getAllByText('You').length).toBeGreaterThan(0);
    
    // Should show "AI" badge for agent-created version (draft-2)
    // The badge text is "AI" not "AI Agent" based on CREATOR_BADGE_CONFIG
    expect(screen.getByText('AI')).toBeInTheDocument();
  });
  
  it('handles case with no active version', () => {
    render(
      <ConflictResolutionDialog
        open={true}
        onClose={mockOnClose}
        canonicalId="exp-1"
        activeVersion={null}
        conflictingVersions={mockConflictingVersions}
        schema={mockSchema}
        onResolve={mockOnResolve}
      />
    );
    
    expect(screen.queryByText('Current Active Version (for reference)')).not.toBeInTheDocument();
    expect(screen.getByText('Conflicting Versions (2)')).toBeInTheDocument();
  });
});
