// A simple console.log wrapper
// This can be expanded later to include more sophisticated logging (e.g., sending logs to a remote service)

enum LogLevel {
  INFO = "INFO",
  WARN = "WARN",
  ERROR = "ERROR",
  DEBUG = "DEBUG",
}

const getTimestamp = (): string => new Date().toISOString();

const log = (
  level: LogLevel,
  message: string,
  ...optionalParams: unknown[]
): void => {
  const timestamp = getTimestamp();
  const prefix = `[${timestamp}] [${level}]`;

  switch (level) {
    case LogLevel.INFO:
      console.info(prefix, message, ...optionalParams);
      break;
    case LogLevel.WARN:
      console.warn(prefix, message, ...optionalParams);
      break;
    case LogLevel.ERROR:
      console.error(prefix, message, ...optionalParams);
      break;
    case LogLevel.DEBUG:
      // Debug logs will only show if NEXT_PUBLIC_DEBUG_LOGGING is true
      if (process.env.NEXT_PUBLIC_DEBUG_LOGGING === "true") {
        console.debug(prefix, message, ...optionalParams);
      }
      break;
    default:
      console.log(prefix, message, ...optionalParams);
  }
};

export const logger = {
  info: (message: string, ...optionalParams: unknown[]) =>
    log(LogLevel.INFO, message, ...optionalParams),
  warn: (message: string, ...optionalParams: unknown[]) =>
    log(LogLevel.WARN, message, ...optionalParams),
  error: (message: string, ...optionalParams: unknown[]) =>
    log(LogLevel.ERROR, message, ...optionalParams),
  debug: (message: string, ...optionalParams: unknown[]) =>
    log(LogLevel.DEBUG, message, ...optionalParams),
};

// Example usage:
// import { logger } from '@/lib/logger';
// logger.info('This is an info message');
// logger.warn('This is a warning');
// logger.error('This is an error', new Error('Something went wrong'));
// logger.debug('This is a debug message, only shown if NEXT_PUBLIC_DEBUG_LOGGING is true');
