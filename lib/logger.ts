// Basic logger utility

const isDevelopment = process.env.NODE_ENV === "development";
const isStaging = process.env.NEXT_PUBLIC_ENABLE_LOGGING === "true";
const shouldLog = isDevelopment || isStaging;

/**
 * Logs an informational message.
 * Logs in development environment or when NEXT_PUBLIC_ENABLE_LOGGING is true.
 * @param message - The message to log.
 * @param context - Optional context data.
 */
export const logInfo = (message: string, context?: unknown): void => {
  if (shouldLog) {
    console.log(`[INFO] ${message}`, context || "");
  }
};

/**
 * Logs a warning message.
 * Logs in development environment or when NEXT_PUBLIC_ENABLE_LOGGING is true.
 * @param message - The message to log.
 * @param context - Optional context data.
 */
export const logWarn = (message: string, context?: unknown): void => {
  if (shouldLog) {
    console.warn(`[WARN] ${message}`, context || "");
  }
};

/**
 * Logs an error message.
 * Always logs errors regardless of environment.
 * @param message - The error message.
 * @param error - The error object or additional context.
 */
export const logError = (message: string, error?: unknown): void => {
  // Always log errors
  console.error(`[ERROR] ${message}`, error || "");
};

/**
 * Logs a debug message.
 * Logs in development environment or when NEXT_PUBLIC_ENABLE_LOGGING is true.
 * @param message - The message to log.
 * @param context - Optional context data.
 */
export const logDebug = (message: string, context?: unknown): void => {
  if (shouldLog) {
    console.debug(`[DEBUG] ${message}`, context || "");
  }
};

const logger = {
  info: logInfo,
  warn: logWarn,
  error: logError,
  debug: logDebug,
};

export default logger;
