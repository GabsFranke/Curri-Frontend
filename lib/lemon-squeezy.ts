/**
 * Lemon Squeezy Client Module
 * 
 * This module provides a client-side integration with Lemon Squeezy's checkout system.
 * It handles Lemon.js initialization, checkout overlay management, and event subscriptions.
 * 
 * Note: This uses the Lemon.js browser library (loaded via script tag), not the Node.js SDK.
 */

// Type Definitions

/**
 * Lemon Squeezy event types that can be subscribed to
 * 
 * Official Lemon.js events:
 * - Checkout.Success: Checkout was successful
 * - PaymentMethodUpdate.Mounted: Payment method overlay loaded
 * - PaymentMethodUpdate.Closed: Payment method overlay closed
 * - PaymentMethodUpdate.Updated: Payment method updated successfully
 * 
 * Custom events (not from Lemon.js, must be triggered manually):
 * - Checkout.Close: Checkout overlay closed without completion
 * - Checkout.Error: Checkout encountered an error
 */
export type LemonSqueezyEventType = 
  | 'Checkout.Success'
  | 'Checkout.Close'
  | 'Checkout.Error'
  | 'PaymentMethodUpdate.Mounted'
  | 'PaymentMethodUpdate.Closed'
  | 'PaymentMethodUpdate.Updated';

/**
 * Event data structure from Lemon.js
 */
export interface LemonSqueezyEventData {
  event: LemonSqueezyEventType;
  data?: {
    type?: string;
    id?: string;
    attributes?: Record<string, unknown>;
    [key: string]: unknown;
  };
}

/**
 * Callback function type for Lemon Squeezy events
 */
export type LemonSqueezyEventCallback = (eventData: LemonSqueezyEventData) => void;

/**
 * Global LemonSqueezy object from Lemon.js library
 */
declare global {
  interface Window {
    LemonSqueezy?: {
      Setup: (config: { eventHandler: (data: LemonSqueezyEventData) => void }) => void;
      Url: {
        Open: (url: string) => void;
      };
    };
    createLemonSqueezy?: () => void;
  }
}

// Module-level state

/**
 * Flag to track if Lemon.js has been initialized
 */
let isInitialized = false;

/**
 * Event listener registry
 * Maps event types to sets of callback functions
 */
const eventListeners = new Map<LemonSqueezyEventType, Set<LemonSqueezyEventCallback>>();

// Lemon.js Initialization

/**
 * Initialize Lemon.js
 * This should be called once when the app loads
 * 
 * According to Lemon Squeezy docs, call window.createLemonSqueezy() to initialize
 */
export function initializeLemonSqueezy(): void {
  if (isInitialized) {
    return;
  }

  if (typeof window === 'undefined') {
    return;
  }

  // Call createLemonSqueezy if available (from the loaded script)
  if (typeof window.createLemonSqueezy === 'function') {
    window.createLemonSqueezy();
  }

  // Set up event handler if LemonSqueezy is available
  if (window.LemonSqueezy) {
    window.LemonSqueezy.Setup({
      eventHandler: (eventData: LemonSqueezyEventData) => {
        dispatchEvent(eventData.event, eventData);
      }
    });
    isInitialized = true;
  }
}

/**
 * Ensure Lemon.js is loaded and initialized
 * Call this before opening checkout to make sure everything is ready
 * 
 * @throws Error if Lemon.js fails to initialize
 */
function ensureLemonSqueezyReady(): void {
  if (typeof window === 'undefined') {
    throw new Error('Cannot initialize Lemon Squeezy on server side');
  }

  // If already initialized, we're good
  if (isInitialized && window.LemonSqueezy) {
    return;
  }

  // Try to initialize
  if (typeof window.createLemonSqueezy === 'function') {
    window.createLemonSqueezy();
  }

  // Set up event handler if not already done
  if (window.LemonSqueezy && !isInitialized) {
    window.LemonSqueezy.Setup({
      eventHandler: (eventData: LemonSqueezyEventData) => {
        dispatchEvent(eventData.event, eventData);
      }
    });
    isInitialized = true;
  } else if (!window.LemonSqueezy) {
    throw new Error('Lemon Squeezy failed to initialize. The script may not be loaded yet.');
  }
}

/**
 * Dispatch an event to all registered callbacks
 * 
 * @param eventType - The type of event to dispatch
 * @param eventData - Event data to pass to callbacks
 */
function dispatchEvent(eventType: LemonSqueezyEventType, eventData: LemonSqueezyEventData): void {
  const listeners = eventListeners.get(eventType);
  
  if (listeners) {
    listeners.forEach((callback) => {
      try {
        callback(eventData);
      } catch (error) {
        console.error(`Error in Lemon Squeezy event callback for ${eventType}:`, error);
      }
    });
  }
}

// Event Subscription

/**
 * Subscribe to a Lemon Squeezy event
 * 
 * @param eventType - The type of event to subscribe to
 * @param callback - Function to call when the event occurs
 * @returns Unsubscribe function for cleanup
 */
export function subscribeToLemonSqueezyEvent(
  eventType: LemonSqueezyEventType,
  callback: LemonSqueezyEventCallback
): () => void {
  // Get or create listener set for this event type
  let listeners = eventListeners.get(eventType);
  
  if (!listeners) {
    listeners = new Set();
    eventListeners.set(eventType, listeners);
  }

  // Add callback to listener set
  listeners.add(callback);

  // Return unsubscribe function
  return () => {
    const currentListeners = eventListeners.get(eventType);
    if (currentListeners) {
      currentListeners.delete(callback);
      
      // Clean up empty listener sets
      if (currentListeners.size === 0) {
        eventListeners.delete(eventType);
      }
    }
  };
}

// Checkout Methods

/**
 * Open Lemon Squeezy checkout overlay with a checkout URL
 * 
 * @param checkoutUrl - The checkout URL returned from the backend
 * @throws Error if Lemon.js is not loaded or checkout cannot be opened
 */
export function openLemonSqueezyCheckout(checkoutUrl: string): void {
  if (typeof window === 'undefined') {
    throw new Error('Cannot open checkout on server side');
  }

  // Ensure Lemon.js is ready
  ensureLemonSqueezyReady();

  if (!window.LemonSqueezy) {
    throw new Error('Lemon.js library not loaded. Add the script tag to your HTML.');
  }

  // Open checkout overlay
  window.LemonSqueezy.Url.Open(checkoutUrl);
}

/**
 * Check if Lemon.js is loaded and available
 * 
 * @returns true if Lemon.js is available, false otherwise
 */
export function isLemonSqueezyAvailable(): boolean {
  return typeof window !== 'undefined' && !!window.LemonSqueezy;
}
