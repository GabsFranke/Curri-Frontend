/**
 * Unit tests for file upload error handling
 * **Validates: Requirements 10.1**
 */

import {
  validateFile,
  uploadProfileFile,
  MAX_FILE_SIZE,
} from '../fileUploadHandler';

// Mock dependencies
const mockCreateSession = jest.fn();
const mockModelGroup: 'fast' | 'quality' = 'fast';
const mockActiveModel = { provider: 'openai' };

describe('File Upload Error Handling', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCreateSession.mockReturnValue({ sessionId: 'test-session-id' });
  });

  describe('validateFile', () => {
    it('should accept valid PDF file', () => {
      const file = new File(['content'], 'resume.pdf', {
        type: 'application/pdf',
      });
      const result = validateFile(file);
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it('should reject file exceeding size limit', () => {
      const largeContent = new Array(MAX_FILE_SIZE + 1).fill('a').join('');
      const file = new File([largeContent], 'large.pdf', {
        type: 'application/pdf',
      });
      const result = validateFile(file);
      expect(result.valid).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.type).toBe('upload_failed');
      expect(result.error?.message).toContain('exceeds 2MB limit');
    });

    it('should reject invalid file type', () => {
      const file = new File(['content'], 'resume.jpg', {
        type: 'image/jpeg',
      });
      const result = validateFile(file);
      expect(result.valid).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.type).toBe('upload_failed');
      expect(result.error?.message).toContain('Invalid file type');
    });

    it('should mark validation errors as retryable', () => {
      const file = new File(['content'], 'resume.jpg', {
        type: 'image/jpeg',
      });
      const result = validateFile(file);
      expect(result.error?.retryable).toBe(true);
    });
  });

  describe('uploadProfileFile', () => {
    it('should create chat session with valid file successfully', async () => {
      const file = new File(['content'], 'resume.pdf', {
        type: 'application/pdf',
      });

      const result = await uploadProfileFile(
        file,
        mockCreateSession,
        mockModelGroup,
        mockActiveModel,
        false // hasExistingData
      );

      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
      expect(mockCreateSession).toHaveBeenCalledWith(
        {
          target_agent_id: 'profiling_coordinator',
          user_message: 'Import my profile from this PDF: resume.pdf',
          model_group: mockModelGroup,
          provider: mockActiveModel.provider,
        },
        file
      );
    });

    it('should handle session creation failure', async () => {
      const file = new File(['content'], 'resume.pdf', {
        type: 'application/pdf',
      });

      mockCreateSession.mockImplementation(() => {
        throw new Error('Session creation failed');
      });

      const result = await uploadProfileFile(
        file,
        mockCreateSession,
        mockModelGroup,
        mockActiveModel,
        false // hasExistingData
      );

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.type).toBe('upload_failed');
      expect(result.error?.message).toContain('Failed to start profile import');
      expect(result.error?.retryable).toBe(true);
    });

    it('should not create session for invalid file', async () => {
      const file = new File(['content'], 'resume.jpg', {
        type: 'image/jpeg',
      });

      const result = await uploadProfileFile(
        file,
        mockCreateSession,
        mockModelGroup,
        mockActiveModel,
        false // hasExistingData
      );

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(mockCreateSession).not.toHaveBeenCalled();
    });

    it('should handle file size validation error', async () => {
      const largeContent = new Array(MAX_FILE_SIZE + 1).fill('a').join('');
      const file = new File([largeContent], 'large.pdf', {
        type: 'application/pdf',
      });

      const result = await uploadProfileFile(
        file,
        mockCreateSession,
        mockModelGroup,
        mockActiveModel,
        false // hasExistingData
      );

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.message).toContain('exceeds 2MB limit');
      expect(mockCreateSession).not.toHaveBeenCalled();
    });

    it('should use correct message when user has existing data', async () => {
      const file = new File(['content'], 'resume.pdf', {
        type: 'application/pdf',
      });

      const result = await uploadProfileFile(
        file,
        mockCreateSession,
        mockModelGroup,
        mockActiveModel,
        true // hasExistingData = true
      );

      expect(result.success).toBe(true);
      expect(mockCreateSession).toHaveBeenCalledWith(
        {
          target_agent_id: 'profiling_coordinator',
          user_message: 'Add information from this PDF to my existing profile: resume.pdf',
          model_group: mockModelGroup,
          provider: mockActiveModel.provider,
        },
        file
      );
    });
  });
});
