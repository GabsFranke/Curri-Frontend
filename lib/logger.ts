// Basic logger utility

/**
 * Logs an informational message.
 * In a production environment, this could be expanded to send logs to a monitoring service.
 * @param message - The message to log.
 * @param context - Optional context data.
 */
export const logInfo = (message: string, context?: unknown): void => {
  console.log(`[INFO] ${message}`, context || "");
};

/**
 * Logs a warning message.
 * @param message - The message to log.
 * @param context - Optional context data.
 */
export const logWarn = (message: string, context?: unknown): void => {
  console.warn(`[WARN] ${message}`, context || "");
};

/**
 * Logs an error message.
 * @param message - The error message.
 * @param error - The error object or additional context.
 */
export const logError = (message: string, error?: unknown): void => {
  console.error(`[ERROR] ${message}`, error || "");
};

/**
 * Logs a debug message.
 * These logs might be filtered out in production builds.
 * @param message - The message to log.
 * @param context - Optional context data.
 */
export const logDebug = (message: string, context?: unknown): void => {
  // In a real application, you might check an environment variable
  // to decide whether to output debug logs.
  // if (process.env.NODE_ENV === "development") {
    console.debug(`[DEBUG] ${message}`, context || "");
  // }
};

const logger = {
  info: logInfo,
  warn: logWarn,
  error: logError,
  debug: logDebug,
};

export default logger;
