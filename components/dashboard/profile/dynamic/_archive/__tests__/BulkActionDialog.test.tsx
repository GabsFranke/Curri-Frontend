/**
 * BulkActionDialog Component Tests
 * 
 * Tests for the bulk action confirmation dialog.
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import { BulkActionDialog, BulkActionResult } from '../BulkActionDialog';

describe('BulkActionDialog', () => {
  const mockOnConfirm = jest.fn();
  const mockOnClose = jest.fn();
  
  const defaultProps = {
    open: true,
    actionType: 'accept' as const,
    itemCount: 5,
    sectionName: 'Work Experience',
    onConfirm: mockOnConfirm,
    onClose: mockOnClose,
  };
  
  beforeEach(() => {
    jest.clearAllMocks();
  });
  
  describe('Confirmation State', () => {
    it('should render confirmation dialog for accept action', () => {
      render(<BulkActionDialog {...defaultProps} />);
      
      expect(screen.getByText('Accept All Drafts')).toBeInTheDocument();
      expect(screen.getByText(/You are about to accepting 5 draft items/i)).toBeInTheDocument();
      expect(screen.getByText(/All draft items will be promoted to active/i)).toBeInTheDocument();
    });
    
    it('should render confirmation dialog for reject action', () => {
      render(<BulkActionDialog {...defaultProps} actionType="reject" />);
      
      expect(screen.getByText('Reject All Drafts')).toBeInTheDocument();
      expect(screen.getByText(/You are about to rejecting 5 draft items/i)).toBeInTheDocument();
      expect(screen.getByText(/This action cannot be undone/i)).toBeInTheDocument();
      expect(screen.getByText(/All draft items will be permanently deleted/i)).toBeInTheDocument();
    });
    
    it('should call onConfirm when Accept All button is clicked', () => {
      render(<BulkActionDialog {...defaultProps} />);
      
      const acceptButton = screen.getByRole('button', { name: /Accept All/i });
      fireEvent.click(acceptButton);
      
      expect(mockOnConfirm).toHaveBeenCalledTimes(1);
    });
    
    it('should call onClose when Cancel button is clicked', () => {
      render(<BulkActionDialog {...defaultProps} />);
      
      const cancelButton = screen.getByRole('button', { name: /Cancel/i });
      fireEvent.click(cancelButton);
      
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });
  
  describe('Processing State', () => {
    it('should render processing state with progress bar', () => {
      render(<BulkActionDialog {...defaultProps} loading={true} progress={50} />);
      
      expect(screen.getByText(/Accepting Drafts.../i)).toBeInTheDocument();
      expect(screen.getByText(/Processing 5 items.../i)).toBeInTheDocument();
      expect(screen.getByText('50%')).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });
    
    it('should disable close button during processing', () => {
      render(<BulkActionDialog {...defaultProps} loading={true} progress={50} />);
      
      const closeButton = screen.getByRole('button', { name: /Close/i });
      expect(closeButton).toBeDisabled();
    });
    
    it('should show correct action verb for reject', () => {
      render(<BulkActionDialog {...defaultProps} actionType="reject" loading={true} progress={75} />);
      
      expect(screen.getByText(/Rejecting Drafts.../i)).toBeInTheDocument();
    });
  });
  
  describe('Complete State - Success', () => {
    const successResult: BulkActionResult = {
      success: true,
      successCount: 5,
      failureCount: 0,
      errors: [],
    };
    
    it('should render success state', () => {
      render(<BulkActionDialog {...defaultProps} result={successResult} />);
      
      expect(screen.getByText('Success')).toBeInTheDocument();
      expect(screen.getByText(/All items accepted/i)).toBeInTheDocument();
      expect(screen.getByText(/Successfully accepted all 5 items/i)).toBeInTheDocument();
      expect(screen.getByText('5 succeeded')).toBeInTheDocument();
    });
    
    it('should call onClose when Close button is clicked', () => {
      render(<BulkActionDialog {...defaultProps} result={successResult} />);
      
      const closeButton = screen.getByRole('button', { name: /Close/i });
      fireEvent.click(closeButton);
      
      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });
  
  describe('Complete State - Partial Success', () => {
    const partialResult: BulkActionResult = {
      success: false,
      successCount: 3,
      failureCount: 2,
      errors: [
        {
          itemId: 'item-1',
          itemTitle: 'Senior Developer at Acme Corp',
          error: 'Network error',
        },
        {
          itemId: 'item-2',
          itemTitle: 'Junior Developer at Tech Inc',
          error: 'Validation failed',
        },
      ],
    };
    
    it('should render partial success state', () => {
      render(<BulkActionDialog {...defaultProps} result={partialResult} />);
      
      expect(screen.getByText('Partial Success')).toBeInTheDocument();
      expect(screen.getByText(/Successfully accepted 3 of 5 items/i)).toBeInTheDocument();
      expect(screen.getByText(/2 items failed/i)).toBeInTheDocument();
      expect(screen.getByText('3 succeeded')).toBeInTheDocument();
      expect(screen.getByText('2 failed')).toBeInTheDocument();
    });
    
    it('should display error details', () => {
      render(<BulkActionDialog {...defaultProps} result={partialResult} />);
      
      expect(screen.getByText('Failed Items:')).toBeInTheDocument();
      expect(screen.getByText('Senior Developer at Acme Corp')).toBeInTheDocument();
      expect(screen.getByText('Network error')).toBeInTheDocument();
      expect(screen.getByText('Junior Developer at Tech Inc')).toBeInTheDocument();
      expect(screen.getByText('Validation failed')).toBeInTheDocument();
    });
  });
  
  describe('Complete State - All Failed', () => {
    const failureResult: BulkActionResult = {
      success: false,
      successCount: 0,
      failureCount: 5,
      errors: [
        {
          itemId: 'item-1',
          itemTitle: 'Item 1',
          error: 'Server error',
        },
      ],
    };
    
    it('should render failure state', () => {
      render(<BulkActionDialog {...defaultProps} result={failureResult} />);
      
      expect(screen.getByText('Operation Failed')).toBeInTheDocument();
      expect(screen.getByText(/All items failed/i)).toBeInTheDocument();
      expect(screen.getByText(/Failed to accepting all 5 items/i)).toBeInTheDocument();
    });
  });
  
  describe('Dialog Behavior', () => {
    it('should not close on backdrop click during processing', () => {
      const { container } = render(
        <BulkActionDialog {...defaultProps} loading={true} progress={50} />
      );
      
      // Try to click backdrop (this is a simplified test)
      const backdrop = container.querySelector('.MuiBackdrop-root');
      if (backdrop) {
        fireEvent.click(backdrop);
      }
      
      // onClose should not be called during processing
      expect(mockOnClose).not.toHaveBeenCalled();
    });
    
    it('should handle singular item count', () => {
      render(<BulkActionDialog {...defaultProps} itemCount={1} />);
      
      expect(screen.getByText(/1 draft item/i)).toBeInTheDocument();
    });
    
    it('should handle plural item count', () => {
      render(<BulkActionDialog {...defaultProps} itemCount={10} />);
      
      expect(screen.getByText(/10 draft items/i)).toBeInTheDocument();
    });
  });
});
