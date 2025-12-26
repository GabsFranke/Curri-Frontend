// Learn more: https://github.com/testing-library/jest-dom
import "@testing-library/jest-dom";

// Mock ResizeObserver for tests
global.ResizeObserver = jest.fn().mockImplementation(() => ({
  observe: jest.fn(),
  unobserve: jest.fn(),
  disconnect: jest.fn(),
}));

// Polyfill document.visibilityState for JSDOM in CI environments
Object.defineProperty(document, "visibilityState", {
  writable: true,
  configurable: true,
  value: "visible",
});

// Polyfill document.hidden for completeness
Object.defineProperty(document, "hidden", {
  writable: true,
  configurable: true,
  value: false,
});

// Suppress JSDOM XMLHttpRequest errors in tests
// These are expected when components make network requests without proper mocks
const originalError = console.error;
beforeAll(() => {
  console.error = (...args: unknown[]) => {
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
    originalError.call(console, ...args);
  };
});

afterAll(() => {
  console.error = originalError;
});
