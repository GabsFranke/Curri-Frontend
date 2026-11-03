import type { Config } from "jest";
import nextJest from "next/jest.js";

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files in your test environment
  dir: "./",
});

// Add any custom config to be passed to Jest
const config: Config = {
  clearMocks: true,
  collectCoverage: true,
  coverageDirectory: "coverage",
  coverageProvider: "v8",
  testEnvironment: "jsdom",
  // One time zone for every test (UTC-3), whatever the machine's.
  globalSetup: "<rootDir>/jest.globalSetup.ts",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"], // Corrected path for XML
  moduleNameMapper: {
    // Handle CSS imports (with CSS modules)
    // https://jestjs.io/docs/webpack#mocking-css-modules
    "^.+\\.module\\.(css|sass|scss)$": "identity-obj-proxy",

    // Handle CSS imports (without CSS modules)
    "^.+\\.(css|sass|scss)$": "<rootDir>/__mocks__/styleMock.js", // Corrected path for XML

    // Handle image imports
    // https://jestjs.io/docs/webpack#handling-static-assets
    "^.+\\.(png|jpg|jpeg|gif|webp|avif|ico|bmp|svg)$": `<rootDir>/__mocks__/fileMock.js`, // Corrected path for XML

    // Handle module aliases
    "^@/components/(.*)$": "<rootDir>/components/$1", // Corrected path for XML
    "^@/app/(.*)$": "<rootDir>/app/$1", // Corrected path for XML
    "^@/lib/(.*)$": "<rootDir>/lib/$1", // Corrected path for XML
    "^@/hooks/(.*)$": "<rootDir>/hooks/$1", // Corrected path for XML
    "^@/store/(.*)$": "<rootDir>/store/$1", // Corrected path for XML
    "^@/styles/(.*)$": "<rootDir>/styles/$1", // Corrected path for XML
    "^@/public/(.*)$": "<rootDir>/public/$1", // Corrected path for XML

    // Handle @next/font
    "@next/font/(.*)": `<rootDir>/__mocks__/nextFontMock.js`, // Corrected path for XML
    // Handle next/font
    "next/font/(.*)": `<rootDir>/__mocks__/nextFontMock.js`, // Corrected path for XML
    // Disable server-only
    "server-only": `<rootDir>/__mocks__/empty.js`, // Corrected path for XML
    
    // Mock markdown dependencies
    "^react-markdown$": "<rootDir>/__mocks__/react-markdown.tsx",
    "^remark-gfm$": "<rootDir>/__mocks__/remark-gfm.ts",
    "^react-syntax-highlighter$": "<rootDir>/__mocks__/react-syntax-highlighter.tsx",
    "^react-syntax-highlighter/dist/cjs/styles/prism$": "<rootDir>/__mocks__/empty.js",
    
    // Mock uuid
    "^uuid$": "<rootDir>/__mocks__/uuid.js"
  },
  // A `*.harness.tsx` file next to tests holds what several test files share; it is not a test.
  testPathIgnorePatterns: ["<rootDir>/node_modules/", "<rootDir>/.next/", "/_archive/", "\\.harness\\.tsx?$"], // Corrected path for XML
  // Replaced files kept in `_archive/` folders are never tested or resolved.
  modulePathIgnorePatterns: ["/_archive/"],
  transformIgnorePatterns: [
    "/node_modules/(?!(@auth0/nextjs-auth0|react-markdown|remark-gfm|react-syntax-highlighter)/)",
    "^.+\\.module\\.(css|sass|scss)$",
  ],
  // preset: 'ts-jest', // ts-jest is not needed when using next/jest
};

// createJestConfig is exported this way to ensure that next/jest can load the Next.js config which is async
export default createJestConfig(config);
