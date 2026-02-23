import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger as honoLogger } from 'hono/logger';
import { ErrorCode, ApplicationError } from '../types';
import { createLogger } from './logger';

const logger = createLogger();

// Create Hono application
export const app = new Hono();

// CORS middleware - only allow localhost
app.use('*', cors({
  origin: (origin) => {
    // Allow requests with no origin (like from Tauri)
    if (!origin) return origin;
    
    // Allow localhost with any port
    if (origin.match(/^https?:\/\/localhost(:\d+)?$/)) {
      return origin;
    }
    if (origin.match(/^https?:\/\/127\.0\.0\.1(:\d+)?$/)) {
      return origin;
    }
    if (origin.match(/^https?:\/\/\[::1\](:\d+)?$/)) {
      return origin;
    }
    if (origin.startsWith('tauri://')) {
      return origin;
    }
    
    return null;
  },
  credentials: true,
}));

// Logging middleware
app.use('*', honoLogger((message) => {
  logger.info(message);
}));

// Error handling middleware
app.onError((err, c) => {
  logger.error('Request error', {
    error: err.message,
    stack: err.stack,
    path: c.req.path,
    method: c.req.method,
  });

  // Handle ApplicationError
  if (isApplicationError(err)) {
    const statusCode = getHttpStatusCode(err.code);
    return c.json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    }, statusCode);
  }

  // Handle unknown errors
  return c.json({
    success: false,
    error: {
      code: ErrorCode.UNKNOWN_ERROR,
      message: 'Internal server error',
      details: process.env.NODE_ENV === 'development' ? err.message : undefined,
    },
  }, 500);
});

// Mount server configuration API
import { configApi } from './config-api';
app.route('/api/servers', configApi);

// Mount MCP connection API
import { mcpApi } from './mcp-api';
app.route('/api/mcp', mcpApi);

// Mount Redmine data API
import { redmineApi } from './redmine-api';
app.route('/api', redmineApi);

// Health check endpoint
app.get('/health', (c) => {
  return c.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

// Helper function to check if error is ApplicationError
function isApplicationError(err: any): err is ApplicationError {
  return err && typeof err.code === 'string' && Object.values(ErrorCode).includes(err.code);
}

// Map error codes to HTTP status codes
function getHttpStatusCode(errorCode: ErrorCode): number {
  const mapping: Record<ErrorCode, number> = {
    // Configuration Errors - 400 Bad Request
    [ErrorCode.CONFIG_LOAD_FAILED]: 500,
    [ErrorCode.CONFIG_SAVE_FAILED]: 500,
    [ErrorCode.CONFIG_VALIDATION_FAILED]: 400,
    [ErrorCode.CONFIG_ENCRYPTION_FAILED]: 500,
    
    // MCP Connection Errors
    [ErrorCode.MCP_CONNECTION_FAILED]: 502,
    [ErrorCode.MCP_PROCESS_SPAWN_FAILED]: 500,
    [ErrorCode.MCP_PROTOCOL_ERROR]: 502,
    [ErrorCode.MCP_TIMEOUT]: 504,
    [ErrorCode.MCP_SERVER_ERROR]: 502,
    
    // API Errors
    [ErrorCode.API_REQUEST_FAILED]: 400,
    [ErrorCode.API_VALIDATION_FAILED]: 400,
    [ErrorCode.API_UNAUTHORIZED]: 401,
    [ErrorCode.API_NOT_FOUND]: 404,
    
    // Redmine Errors
    [ErrorCode.REDMINE_AUTH_FAILED]: 401,
    [ErrorCode.REDMINE_PERMISSION_DENIED]: 403,
    [ErrorCode.REDMINE_NOT_FOUND]: 404,
    [ErrorCode.REDMINE_CONNECTION_FAILED]: 502,
    
    // System Errors
    [ErrorCode.HONO_SERVER_START_FAILED]: 500,
    [ErrorCode.FILE_SYSTEM_ERROR]: 500,
    [ErrorCode.UNKNOWN_ERROR]: 500,
  };

  return mapping[errorCode] || 500;
}

// Start server function
export async function startServer(port: number): Promise<{ port: number; close: () => Promise<void> }> {
  try {
    logger.info(`Starting Hono server on port ${port}`);
    
    const { serve } = await import('@hono/node-server');
    
    // Start the server
    const server = serve({
      fetch: app.fetch,
      port,
    });
    
    logger.info(`Hono server ready on http://localhost:${port}`);
    
    return {
      port,
      close: async () => {
        logger.info('Stopping Hono server');
        server.close();
      },
    };
  } catch (error) {
    logger.error('Failed to start Hono server', { error });
    throw {
      code: ErrorCode.HONO_SERVER_START_FAILED,
      message: 'Failed to start Hono server',
      details: error,
      timestamp: new Date().toISOString(),
    } as ApplicationError;
  }
}
