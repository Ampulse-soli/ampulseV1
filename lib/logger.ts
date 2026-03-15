/**
 * Simple logger utility that only outputs in development mode.
 * Use this instead of console.log/console.warn in production code.
 * console.error is kept directly for actual error handling.
 */

const isDev = process.env.NODE_ENV === 'development';

export const logger = {
  log: (...args: unknown[]) => {
    if (isDev) console.log(...args);
  },
  warn: (...args: unknown[]) => {
    if (isDev) console.warn(...args);
  },
  debug: (...args: unknown[]) => {
    if (isDev) console.log('[DEBUG]', ...args);
  },
};

export default logger;
