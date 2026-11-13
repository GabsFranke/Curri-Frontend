/**
 * Tests for Lemon Squeezy client module
 */

import type { LemonSqueezyEventType, LemonSqueezyEventCallback } from '../lemon-squeezy';

describe('Lemon Squeezy Client', () => {
  let openLemonSqueezyCheckout: (url: string) => void;
  let subscribeToLemonSqueezyEvent: (
    eventType: LemonSqueezyEventType,
    callback: LemonSqueezyEventCallback
  ) => () => void;

  beforeEach(async () => {
    // Reset window.LemonSqueezy before each test
    delete (window as unknown as Record<string, unknown>).LemonSqueezy;
    delete (window as unknown as Record<string, unknown>).createLemonSqueezy;
    jest.clearAllMocks();
    
    // Reset modules to clear isInitialized flag
    jest.resetModules();
    
    // Re-import functions after reset
    const lemonSqueezyModule = await import('../lemon-squeezy');
    openLemonSqueezyCheckout = lemonSqueezyModule.openLemonSqueezyCheckout;
    subscribeToLemonSqueezyEvent = lemonSqueezyModule.subscribeToLemonSqueezyEvent;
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
      }).toThrow('Lemon Squeezy failed to initialize');
    });

    it('should initialize before opening if not initialized', () => {
      const openMock = jest.fn();
      const setupMock = jest.fn();
      const createMock = jest.fn(() => {
        // Simulate createLemonSqueezy making LemonSqueezy available
        (window as unknown as Record<string, unknown>).LemonSqueezy = {
          Setup: setupMock,
          Url: { Open: openMock },
        };
      });
      
      (window as unknown as Record<string, unknown>).createLemonSqueezy = createMock;

      openLemonSqueezyCheckout('https://example.lemonsqueezy.com/checkout/test');

      expect(createMock).toHaveBeenCalled();
      expect(setupMock).toHaveBeenCalled();
      expect(openMock).toHaveBeenCalled();
    });
  });

  describe('subscribeToLemonSqueezyEvent', () => {
    let setupMock: jest.Mock;
    let eventHandler: (data: { event: string; data?: unknown }) => void;

    beforeEach(() => {
      setupMock = jest.fn((config) => {
        eventHandler = config.eventHandler;
      });
      (window as unknown as Record<string, unknown>).createLemonSqueezy = jest.fn();
      (window as unknown as Record<string, unknown>).LemonSqueezy = {
        Setup: setupMock,
        Url: { Open: jest.fn() },
      };

      // Opening a checkout sets up the event handler
      openLemonSqueezyCheckout('https://example.lemonsqueezy.com/checkout/test');
    });

    it('should call callback when event is dispatched', () => {
      const callback = jest.fn();
      subscribeToLemonSqueezyEvent('Checkout.Success', callback);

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
      const callback = jest.fn();
      const unsubscribe = subscribeToLemonSqueezyEvent('Checkout.Success', callback);

      // Unsubscribe
      unsubscribe();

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
