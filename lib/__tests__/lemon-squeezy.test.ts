/**
 * Tests for Lemon Squeezy client module
 */

import {
  initializeLemonSqueezy,
  openLemonSqueezyCheckout,
  isLemonSqueezyAvailable,
  subscribeToLemonSqueezyEvent,
} from '../lemon-squeezy';

describe('Lemon Squeezy Client', () => {
  beforeEach(() => {
    // Reset window.LemonSqueezy before each test
    delete (window as unknown as Record<string, unknown>).LemonSqueezy;
    delete (window as unknown as Record<string, unknown>).createLemonSqueezy;
    jest.clearAllMocks();
  });

  describe('initializeLemonSqueezy', () => {
    it('should call createLemonSqueezy if available', () => {
      const createMock = jest.fn();
      (window as unknown as Record<string, unknown>).createLemonSqueezy = createMock;

      initializeLemonSqueezy();

      expect(createMock).toHaveBeenCalled();
    });

    it('should setup event handler when LemonSqueezy is available', () => {
      const setupMock = jest.fn();
      (window as unknown as Record<string, unknown>).createLemonSqueezy = jest.fn();
      (window as unknown as Record<string, unknown>).LemonSqueezy = {
        Setup: setupMock,
        Url: { Open: jest.fn() },
      };

      initializeLemonSqueezy();

      expect(setupMock).toHaveBeenCalledWith({
        eventHandler: expect.any(Function),
      });
    });

    it('should not initialize twice', () => {
      const setupMock = jest.fn();
      (window as unknown as Record<string, unknown>).createLemonSqueezy = jest.fn();
      (window as unknown as Record<string, unknown>).LemonSqueezy = {
        Setup: setupMock,
        Url: { Open: jest.fn() },
      };

      initializeLemonSqueezy();
      initializeLemonSqueezy();

      expect(setupMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('openLemonSqueezyCheckout', () => {
    it('should open checkout when LemonSqueezy is loaded', () => {
      const openMock = jest.fn();
      const setupMock = jest.fn();
      (window as unknown as Record<string, unknown>).LemonSqueezy = {
        Setup: setupMock,
        Url: { Open: openMock },
      };

      const checkoutUrl = 'https://example.lemonsqueezy.com/checkout/test';
      openLemonSqueezyCheckout(checkoutUrl);

      expect(openMock).toHaveBeenCalledWith(checkoutUrl);
    });

    it('should throw error if LemonSqueezy is not loaded', () => {
      expect(() => {
        openLemonSqueezyCheckout('https://example.lemonsqueezy.com/checkout/test');
      }).toThrow('Lemon.js library not loaded');
    });

    it('should initialize before opening if not initialized', () => {
      const openMock = jest.fn();
      const setupMock = jest.fn();
      const createMock = jest.fn();
      
      (window as unknown as Record<string, unknown>).createLemonSqueezy = createMock;
      (window as unknown as Record<string, unknown>).LemonSqueezy = {
        Setup: setupMock,
        Url: { Open: openMock },
      };

      openLemonSqueezyCheckout('https://example.lemonsqueezy.com/checkout/test');

      expect(createMock).toHaveBeenCalled();
      expect(openMock).toHaveBeenCalled();
    });
  });

  describe('isLemonSqueezyAvailable', () => {
    it('should return true when LemonSqueezy is loaded', () => {
      (window as unknown as Record<string, unknown>).LemonSqueezy = {
        Setup: jest.fn(),
        Url: { Open: jest.fn() },
      };

      expect(isLemonSqueezyAvailable()).toBe(true);
    });

    it('should return false when LemonSqueezy is not loaded', () => {
      expect(isLemonSqueezyAvailable()).toBe(false);
    });
  });

  describe('subscribeToLemonSqueezyEvent', () => {
    it('should call callback when event is dispatched', () => {
      const setupMock = jest.fn();
      (window as unknown as Record<string, unknown>).createLemonSqueezy = jest.fn();
      (window as unknown as Record<string, unknown>).LemonSqueezy = {
        Setup: setupMock,
        Url: { Open: jest.fn() },
      };

      initializeLemonSqueezy();

      const callback = jest.fn();
      subscribeToLemonSqueezyEvent('Checkout.Success', callback);

      // Get the event handler that was registered
      const eventHandler = setupMock.mock.calls[0][0].eventHandler;

      // Simulate an event
      eventHandler({
        event: 'Checkout.Success',
        data: { id: 'test-123' },
      });

      expect(callback).toHaveBeenCalledWith({
        event: 'Checkout.Success',
        data: { id: 'test-123' },
      });
    });

    it('should unsubscribe when unsubscribe function is called', () => {
      const setupMock = jest.fn();
      (window as unknown as Record<string, unknown>).createLemonSqueezy = jest.fn();
      (window as unknown as Record<string, unknown>).LemonSqueezy = {
        Setup: setupMock,
        Url: { Open: jest.fn() },
      };

      initializeLemonSqueezy();

      const callback = jest.fn();
      const unsubscribe = subscribeToLemonSqueezyEvent('Checkout.Success', callback);

      // Unsubscribe
      unsubscribe();

      // Get the event handler
      const eventHandler = setupMock.mock.calls[0][0].eventHandler;

      // Simulate an event
      eventHandler({
        event: 'Checkout.Success',
        data: { id: 'test-123' },
      });

      // Callback should not be called
      expect(callback).not.toHaveBeenCalled();
    });
  });
});
