// Learn more: https://github.com/testing-library/jest-dom
import "@testing-library/jest-dom";

// Components read the locale with `useLocale`, which needs a provider; tests run in English.
jest.mock("next-intl", () => ({ ...jest.requireActual("next-intl"), useLocale: () => "en" }));

// Mock ResizeObserver for tests
global.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

// Mock document.visibilityState for SWR and other libraries
Object.defineProperty(document, 'visibilityState', {
  writable: true,
  configurable: true,
  value: 'visible',
});

// Mock document.hidden for compatibility
Object.defineProperty(document, 'hidden', {
  writable: true,
  configurable: true,
  value: false,
});

// Suppress JSDOM XMLHttpRequest errors and React act() warnings in tests
// These are expected when components make network requests without proper mocks
const originalError = console.error;
const originalWarn = console.warn;

beforeAll(() => {
  console.error = (...args: unknown[]) => {
    // Suppress XMLHttpRequest errors
    if (
      typeof args[0] === "string" &&
      args[0].includes("XMLHttpRequest")
    ) {
      return;
    }
    if (
      typeof args[0] === "object" &&
      args[0] !== null &&
      "type" in args[0] &&
      args[0].type === "XMLHttpRequest"
    ) {
      return;
    }
    
    // Suppress React act() warnings about suspended resources
    if (
      typeof args[0] === "string" &&
      (args[0].includes("act(...)") || 
       args[0].includes("suspended resource"))
    ) {
      return;
    }
    
    originalError.call(console, ...args);
  };

  // Suppress expected warnings from store tests
  console.warn = (...args: unknown[]) => {
    if (typeof args[0] === "string") {
      const message = args[0];
      // Suppress expected store warnings during tests
      if (
        message.includes("Cannot save edit:") ||
        message.includes("Unsupported deletion path:") ||
        message.includes("Cannot delete element:") ||
        message.includes("Deletion of section metadata") ||
        message.includes("Document with id") && message.includes("is already initialized")
      ) {
        return;
      }
    }
    originalWarn.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
  console.warn = originalWarn;
});
