/**
 * Unit tests for API error handling
 * **Validates: Requirements 10.2, 10.3**
 */

import {
  checkCreditBalance,
  checkProfileImportStatus,
  handleNavigationError,
  shouldAllowProgression,
  getErrorAction,
} from '../apiErrorHandler';

// Mock fetch globally
global.fetch = jest.fn();

describe('API Error Handling', () => {
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    // Suppress console.error for cleaner test output
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe('checkCreditBalance', () => {
    it('should return credit balance on success', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({ creditBalance: 100 }),
      });

      const result = await checkCreditBalance('user123');
      expect(result.balance).toBe(100);
      expect(result.error).toBeUndefined();
    });

    it('should handle API error and allow progression', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

      const result = await checkCreditBalance('user123');
      expect(result.balance).toBeNull();
      expect(result.error).toBeDefined();
      expect(result.error?.type).toBe('api_error');
      expect(result.error?.retryable).toBe(false);
      expect(result.error?.message).toContain('continue with the tutorial');
    });

    it('should handle network error and allow progression', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(
        new Error('Network error')
      );

      const result = await checkCreditBalance('user123');
      expect(result.balance).toBeNull();
      expect(result.error).toBeDefined();
      expect(result.error?.type).toBe('api_error');
      expect(result.error?.retryable).toBe(false);
    });

    it('should handle missing credit balance', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({}),
      });

      const result = await checkCreditBalance('user123');
      expect(result.balance).toBe(0);
      expect(result.error).toBeUndefined();
    });
  });

  describe('checkProfileImportStatus', () => {
    it('should return profile status on success', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => [
          { id: 1, type: 'experience' },
          { id: 2, type: 'education' },
        ],
      });

      const result = await checkProfileImportStatus('user123');
      expect(result.hasProfile).toBe(true);
      expect(result.sectionCount).toBe(2);
      expect(result.error).toBeUndefined();
    });

    it('should handle empty profile sections', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => [],
      });

      const result = await checkProfileImportStatus('user123');
      expect(result.hasProfile).toBe(false);
      expect(result.sectionCount).toBe(0);
      expect(result.error).toBeUndefined();
    });

    it('should handle API error with retryable error', async () => {
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

      const result = await checkProfileImportStatus('user123');
      expect(result.hasProfile).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.type).toBe('import_failed');
      expect(result.error?.retryable).toBe(true);
    });

    it('should handle network error with retryable error', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(
        new Error('Network error')
      );

      const result = await checkProfileImportStatus('user123');
      expect(result.hasProfile).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.type).toBe('import_failed');
      expect(result.error?.retryable).toBe(true);
    });
  });

  describe('handleNavigationError', () => {
    it('should create navigation error', () => {
      const error = handleNavigationError(
        '/dashboard/profile',
        new Error('Navigation failed'),
        'user123'
      );

      expect(error.type).toBe('navigation_failed');
      expect(error.message).toContain('/dashboard/profile');
      expect(error.message).toContain('continue with the next step');
      expect(error.retryable).toBe(false);
    });

    it('should handle non-Error objects', () => {
      const error = handleNavigationError(
        '/dashboard',
        'String error',
        'user123'
      );

      expect(error.type).toBe('navigation_failed');
      expect(error.retryable).toBe(false);
    });
  });

  describe('shouldAllowProgression', () => {
    it('should allow progression for api_error', () => {
      const error = {
        type: 'api_error' as const,
        message: 'API failed',
        retryable: false,
      };
      expect(shouldAllowProgression(error)).toBe(true);
    });

    it('should allow progression for navigation_failed', () => {
      const error = {
        type: 'navigation_failed' as const,
        message: 'Navigation failed',
        retryable: false,
      };
      expect(shouldAllowProgression(error)).toBe(true);
    });

    it('should not allow progression for upload_failed', () => {
      const error = {
        type: 'upload_failed' as const,
        message: 'Upload failed',
        retryable: true,
      };
      expect(shouldAllowProgression(error)).toBe(false);
    });

    it('should not allow progression for import_failed', () => {
      const error = {
        type: 'import_failed' as const,
        message: 'Import failed',
        retryable: true,
      };
      expect(shouldAllowProgression(error)).toBe(false);
    });
  });

  describe('getErrorAction', () => {
    it('should return retry for retryable errors', () => {
      const error = {
        type: 'upload_failed' as const,
        message: 'Upload failed',
        retryable: true,
      };
      expect(getErrorAction(error)).toBe('retry');
    });

    it('should return continue for api_error', () => {
      const error = {
        type: 'api_error' as const,
        message: 'API failed',
        retryable: false,
      };
      expect(getErrorAction(error)).toBe('continue');
    });

    it('should return continue for navigation_failed', () => {
      const error = {
        type: 'navigation_failed' as const,
        message: 'Navigation failed',
        retryable: false,
      };
      expect(getErrorAction(error)).toBe('continue');
    });

    it('should return skip for non-retryable, non-progression errors', () => {
      const error = {
        type: 'import_failed' as const,
        message: 'Import failed',
        retryable: false,
      };
      expect(getErrorAction(error)).toBe('skip');
    });
  });
});
