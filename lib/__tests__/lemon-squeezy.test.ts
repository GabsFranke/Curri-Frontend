/**
 * Tests for Lemon Squeezy client module
 */

describe('Lemon Squeezy Client', () => {
  let initializeLemonSqueezy: () => void;
  let openLemonSqueezyCheckout: (url: string) => void;
  let isLemonSqueezyAvailable: () => boolean;
  let subscribeToLemonSqueezyEvent: (
    eventType: string,
    callback: (data: unknown) => void
  ) => () => void;

  beforeEach(() => {
    // Reset window.LemonSqueezy before each test
    delete (window as unknown as Record<string, unknown>).LemonSqueezy;
    delete (window as unknown as Record<string, unknown>).createLemonSqueezy;
    jest.clearAllMocks();
    
    // Reset modules to clear isInitialized flag
    jest.resetModules();
    
    // Re-import functions after reset
    const module = require('../lemon-squeezy');
    initializeLemonSqueezy = module.initializeLemonSqueezy;
    openLemonSqueezyCheckout = module.openLemonSqueezyCheckout;
    isLemonSqueezyAvailable = module.isLemonSqueezyAvailable;
    subscribeToLemonSqueezyEvent = module.subscribeToLemonSqueezyEvent;
  });

  describe('initializeLemonSqueezy', () => {
    it('should call createLemonSqueezy if available', () => {
      const createMock = jest.fn();
      const setupMock = jest.fn();
      (window as unknown as Record<string, unknown>).createLemonSqueezy = createMock;
      (window as unknown as Record<string, unknown>).LemonSqueezy = {
        Setup: setupMock,
        Url: { Open: jest.fn() },
      };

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
      const createMock = jest.fn();
      (window as unknown as Record<string, unknown>).createLemonSqueezy = createMock;
      (window as unknown as Record<string, unknown>).LemonSqueezy = {
        Setup: setupMock,
        Url: { Open: jest.fn() },
      };

      initializeLemonSqueezy();
      initializeLemonSqueezy();

      expect(createMock).toHaveBeenCalledTimes(1);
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

      initializeLemonSqueezy();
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
