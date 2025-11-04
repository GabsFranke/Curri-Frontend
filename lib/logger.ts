// Basic logger utility

const isDevelopment = process.env.NODE_ENV === "development";

/**
 * Logs an informational message.
 * Only logs in development environment.
 * @param message - The message to log.
 * @param context - Optional context data.
 */
export const logInfo = (message: string, context?: unknown): void => {
  if (isDevelopment) {
    console.log(`[INFO] ${message}`, context || "");
  }
};

/**
 * Logs a warning message.
 * Only logs in development environment.
 * @param message - The message to log.
 * @param context - Optional context data.
 */
export const logWarn = (message: string, context?: unknown): void => {
  if (isDevelopment) {
    console.warn(`[WARN] ${message}`, context || "");
  }
};

/**
 * Logs an error message.
 * Only logs in development environment.
 * @param message - The error message.
 * @param error - The error object or additional context.
 */
export const logError = (message: string, error?: unknown): void => {
  if (isDevelopment) {
    console.error(`[ERROR] ${message}`, error || "");
  }
};

/**
 * Logs a debug message.
 * Only logs in development environment.
 * @param message - The message to log.
 * @param context - Optional context data.
 */
export const logDebug = (message: string, context?: unknown): void => {
  if (isDevelopment) {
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
