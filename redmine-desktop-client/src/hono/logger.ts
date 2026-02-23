import winston from 'winston';
import path from 'path';

// Logger instance (will be initialized lazily)
let loggerInstance: winston.Logger | null = null;

// Get app data directory (will be provided by Tauri in production)
function getLogDirectory(): string {
  // In development, use local logs directory
  if (process.env.NODE_ENV === 'development') {
    return path.join(process.cwd(), 'logs');
  }
  
  // In production, this should be set by the Tauri backend
  // For now, fallback to current directory
  return process.env.APP_DATA_DIR 
    ? path.join(process.env.APP_DATA_DIR, 'logs')
    : path.join(process.cwd(), 'logs');
}

export function createLogger(): winston.Logger {
  if (loggerInstance) {
    return loggerInstance;
  }

  const logDir = getLogDirectory();
  const logLevel = process.env.LOG_LEVEL || 'info';

  loggerInstance = winston.createLogger({
    level: logLevel,
    format: winston.format.combine(
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.errors({ stack: true }),
      winston.format.json()
    ),
    transports: [
      // Error log file
      new winston.transports.File({
        filename: path.join(logDir, 'error.log'),
        level: 'error',
        maxsize: 5242880, // 5MB
        maxFiles: 5,
      }),
      // Combined log file
      new winston.transports.File({
        filename: path.join(logDir, 'combined.log'),
        maxsize: 5242880, // 5MB
        maxFiles: 5,
      }),
    ],
  });

  // Add console transport in development
  if (process.env.NODE_ENV !== 'production') {
    loggerInstance.add(new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    }));
  }

  return loggerInstance;
}

// Export a default logger instance
export const logger = createLogger();
