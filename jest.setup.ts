// Learn more: https://github.com/testing-library/jest-dom
import "@testing-library/jest-dom";

// Components read the locale with `useLocale`, which needs a provider; tests run in English.
// Components read their text from messages/en with no provider around them: the hooks and the server
// functions answer in English from the real message files, so a test asserts the English the page shows.
// A test that mocks next-intl or next-intl/server itself replaces these.
jest.mock("next-intl", () => {
  const actual = jest.requireActual("next-intl");
  const messages = jest.requireActual("./messages/en").default;
  // One translator per namespace, the same on every render, as the real hook's is.
  const translators = new Map<string, unknown>();
  const translatorFor = (namespace?: string) => {
    const key = namespace ?? "";
    if (!translators.has(key)) translators.set(key, actual.createTranslator({ locale: "en", messages, namespace }));
    return translators.get(key);
  };
  const formatter = actual.createFormatter({ locale: "en" });
  return {
    ...actual,
    useLocale: () => "en",
    useMessages: () => messages,
    useTranslations: translatorFor,
    useFormatter: () => formatter,
  };
});
jest.mock("next-intl/server", () => {
  const actual = jest.requireActual("next-intl");
  const messages = jest.requireActual("./messages/en").default;
  const namespaceOf = (options?: string | { namespace?: string }) =>
    typeof options === "string" ? options : options?.namespace;
  return {
    ...jest.requireActual("next-intl/server"),
    getLocale: async () => "en",
    getMessages: async () => messages,
    getTranslations: async (options?: string | { namespace?: string }) =>
      actual.createTranslator({ locale: "en", messages, namespace: namespaceOf(options) }),
    getFormatter: async () => actual.createFormatter({ locale: "en" }),
  };
});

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
