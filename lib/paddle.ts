/**
 * Paddle.js Integration
 *
 * This module handles the Paddle.js SDK initialization and checkout functionality.
 */

import { initializePaddle, Paddle } from "@paddle/paddle-js";

let paddleInstance: Paddle | null = null;

// Event listener management
type PaddleEventType =
  | "checkout.completed"
  | "checkout.closed"
  | "checkout.customer.created";
type PaddleEventData = Record<string, unknown>;
type PaddleEventCallback = (data: PaddleEventData) => void;

const eventListeners = new Map<PaddleEventType, Set<PaddleEventCallback>>();

/**
 * Subscribe to Paddle events
 * @param eventType - Type of event to listen for
 * @param callback - Callback function to execute when event fires
 * @returns Unsubscribe function
 */
export function subscribeToPaddleEvent(
  eventType: PaddleEventType,
  callback: PaddleEventCallback
): () => void {
  if (!eventListeners.has(eventType)) {
    eventListeners.set(eventType, new Set());
  }

  eventListeners.get(eventType)!.add(callback);

  // Return unsubscribe function
  return () => {
    const listeners = eventListeners.get(eventType);
    if (listeners) {
      listeners.delete(callback);
    }
  };
}

/**
 * Dispatch event to all registered listeners
 */
function dispatchPaddleEvent(eventType: string, data: PaddleEventData) {
  const listeners = eventListeners.get(eventType as PaddleEventType);
  if (listeners) {
    listeners.forEach((callback) => {
      try {
        callback(data);
      } catch (error) {
        console.error(
          `[Paddle] Error in event listener for ${eventType}:`,
          error
        );
      }
    });
  }
}

/**
 * Initialize Paddle.js SDK
 * @returns Paddle instance
 */
export async function getPaddleInstance(): Promise<Paddle | null> {
  if (paddleInstance) {
    return paddleInstance;
  }

  try {
    // Get environment from config
    const environment = process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT || "sandbox";
    const token = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;

    if (!token) {
      console.error("[Paddle] NEXT_PUBLIC_PADDLE_CLIENT_TOKEN not configured");
      return null;
    }

    // Initialize Paddle with event callback
    const instance = await initializePaddle({
      environment: environment as "sandbox" | "production",
      token,
      eventCallback: (event) => {
        console.log("[Paddle] Event:", event);

        // Dispatch to registered listeners
        if (event.name) {
          // Convert event data to our type, defaulting to empty object if undefined
          const eventData: PaddleEventData = (event.data ??
            {}) as PaddleEventData;
          dispatchPaddleEvent(event.name, eventData);
        }
      },
    });

    paddleInstance = instance ?? null;

    console.log("[Paddle] SDK initialized successfully");
    return paddleInstance;
  } catch (error) {
    console.error("[Paddle] Failed to initialize SDK:", error);
    return null;
  }
}

/**
 * Open Paddle checkout overlay with a transaction ID
 * @param transactionId - Paddle transaction ID
 * @returns Promise that resolves immediately after opening (does not wait for completion)
 */
export async function openPaddleCheckout(transactionId: string): Promise<void> {
  const paddle = await getPaddleInstance();

  if (!paddle) {
    throw new Error("Paddle SDK not initialized");
  }

  try {
    // Type assertion needed due to Paddle SDK type limitations
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (paddle.Checkout.open as any)({
      transactionId,
      settings: {
        displayMode: "overlay",
        theme: "light",
        locale: "en",
      },
    });

    console.log(
      "[Paddle] Checkout overlay opened for transaction:",
      transactionId
    );
  } catch (error) {
    console.error("[Paddle Checkout] Error opening checkout:", error);
    throw error;
  }
}

/**
 * Open Paddle checkout overlay with items (for one-time purchases)
 * @param priceId - Paddle price ID
 * @param quantity - Quantity (default: 1)
 * @returns Promise that resolves immediately after opening (does not wait for completion)
 */
export async function openPaddleCheckoutWithItems(
  priceId: string,
  quantity: number = 1
): Promise<void> {
  const paddle = await getPaddleInstance();

  if (!paddle) {
    throw new Error("Paddle SDK not initialized");
  }

  try {
    // Type assertion needed due to Paddle SDK type limitations
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (paddle.Checkout.open as any)({
      items: [{ priceId, quantity }],
      settings: {
        displayMode: "overlay",
        theme: "light",
        locale: "en",
      },
    });

    console.log("[Paddle] Checkout overlay opened for priceId:", priceId);
  } catch (error) {
    console.error("[Paddle Checkout] Error opening checkout:", error);
    throw error;
  }
}
