// MCP Connection Management API endpoints
import { Hono } from 'hono';
import { ConnectionManager } from '../mcp/connection-manager';
import { ServerConfig, ErrorCode, APIResponse, MCPConnectionState, MCPCapabilities } from '../types';
import { createLogger } from './logger';
import { getServerConfigs } from './config-api';

const logger = createLogger();

// Create a singleton ConnectionManager instance
const connectionManager = new ConnectionManager();

// Create a sub-app for MCP connection routes
export const mcpApi = new Hono();

/**
 * POST /api/mcp/connect/:id
 * Connect to an MCP server
 * 
 * Error handling:
 * - Connection timeout (30s for initialization)
 * - Process spawn failures (ENOENT, permission errors)
 * - Protocol errors (invalid responses, handshake failures)
 */
mcpApi.post('/connect/:id', async (c) => {
  const serverId = c.req.param('id');
  
  try {
    logger.info('POST /api/mcp/connect/:id - Connecting to MCP server', { serverId });
    
    // Find the server configuration
    const serverConfigs = getServerConfigs();
    const config = serverConfigs.find(cfg => cfg.id === serverId);
    
    if (!config) {
      logger.warn('Server configuration not found', { serverId });
      return c.json<APIResponse<never>>({
        success: false,
        error: {
          code: ErrorCode.API_NOT_FOUND,
          message: 'Server configuration not found',
          details: { serverId },
        },
      }, 404);
    }
    
    // Attempt to connect with timeout handling
    const connectionState = await connectionManager.connect(config);
    
    logger.info('MCP server connected successfully', { 
      serverId, 
      toolCount: connectionState.capabilities?.tools.length || 0 
    });
    
    return c.json<APIResponse<MCPConnectionState>>({
      success: true,
      data: connectionState,
    });
  } catch (error) {
    logger.error('Failed to connect to MCP server', { serverId, error });
    
    // Get config for error logging
    const serverConfigs = getServerConfigs();
    const config = serverConfigs.find(cfg => cfg.id === serverId);
    
    // Determine error code based on error message
    const errorMessage = error instanceof Error ? error.message : String(error);
    let errorCode = ErrorCode.MCP_CONNECTION_FAILED;
    let statusCode = 502;
    
    // Timeout errors
    if (errorMessage.includes('timeout')) {
      errorCode = ErrorCode.MCP_TIMEOUT;
      statusCode = 504;
      logger.warn('MCP connection timeout', { serverId, timeout: '30s' });
    } 
    // Process spawn failures
    else if (errorMessage.includes('spawn') || errorMessage.includes('ENOENT') || 
             errorMessage.includes('EACCES') || errorMessage.includes('Failed to spawn')) {
      errorCode = ErrorCode.MCP_PROCESS_SPAWN_FAILED;
      statusCode = 500;
      logger.error('MCP process spawn failed', { 
        serverId, 
        command: config?.command,
        hint: 'Check if the command exists and is executable'
      });
    } 
    // Protocol/initialization errors
    else if (errorMessage.includes('protocol') || errorMessage.includes('initialize') || 
             errorMessage.includes('initialization')) {
      errorCode = ErrorCode.MCP_PROTOCOL_ERROR;
      statusCode = 502;
      logger.error('MCP protocol error', { serverId, details: errorMessage });
    }
    // Already connected error
    else if (errorMessage.includes('already connected')) {
      errorCode = ErrorCode.MCP_CONNECTION_FAILED;
      statusCode = 409; // Conflict
      logger.warn('Server already connected', { serverId });
    }
    
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: errorCode,
        message: getErrorMessage(errorCode),
        details: {
          originalError: errorMessage,
          serverId,
          timestamp: new Date().toISOString(),
        },
      },
    }, statusCode);
  }
});

/**
 * POST /api/mcp/disconnect/:id
 * Disconnect from an MCP server
 */
mcpApi.post('/disconnect/:id', (c) => {
  const serverId = c.req.param('id');
  
  logger.info('POST /api/mcp/disconnect/:id - Disconnecting from MCP server', { serverId });
  
  // Check if server is connected
  if (!connectionManager.isConnected(serverId)) {
    logger.warn('Server is not connected', { serverId });
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_NOT_FOUND,
        message: 'Server is not connected',
        details: { serverId },
      },
    }, 404);
  }
  
  // Disconnect
  connectionManager.disconnect(serverId);
  
  logger.info('MCP server disconnected successfully', { serverId });
  
  return c.json<APIResponse<{ serverId: string }>>({
    success: true,
    data: { serverId },
  });
});

/**
 * GET /api/mcp/status/:id
 * Get connection status for an MCP server
 */
mcpApi.get('/status/:id', (c) => {
  const serverId = c.req.param('id');
  
  logger.info('GET /api/mcp/status/:id - Getting connection status', { serverId });
  
  const connectionState = connectionManager.getConnectionState(serverId);
  
  if (!connectionState) {
    logger.warn('Connection state not found', { serverId });
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_NOT_FOUND,
        message: 'Connection state not found',
        details: { serverId },
      },
    }, 404);
  }
  
  return c.json<APIResponse<MCPConnectionState>>({
    success: true,
    data: connectionState,
  });
});

/**
 * GET /api/mcp/capabilities/:id
 * Get server capabilities for a connected MCP server
 */
mcpApi.get('/capabilities/:id', (c) => {
  const serverId = c.req.param('id');
  
  logger.info('GET /api/mcp/capabilities/:id - Getting server capabilities', { serverId });
  
  const connectionState = connectionManager.getConnectionState(serverId);
  
  if (!connectionState) {
    logger.warn('Connection state not found', { serverId });
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_NOT_FOUND,
        message: 'Connection state not found',
        details: { serverId },
      },
    }, 404);
  }
  
  if (connectionState.status !== 'connected' || !connectionState.capabilities) {
    logger.warn('Server is not connected or capabilities not available', { serverId, status: connectionState.status });
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.MCP_CONNECTION_FAILED,
        message: 'Server is not connected or capabilities not available',
        details: { serverId, status: connectionState.status },
      },
    }, 400);
  }
  
  return c.json<APIResponse<MCPCapabilities>>({
    success: true,
    data: connectionState.capabilities,
  });
});

// Helper function to map error codes to HTTP status codes
function getHttpStatusCode(errorCode: ErrorCode): number {
  const mapping: Record<ErrorCode, number> = {
    [ErrorCode.MCP_CONNECTION_FAILED]: 502,
    [ErrorCode.MCP_PROCESS_SPAWN_FAILED]: 500,
    [ErrorCode.MCP_PROTOCOL_ERROR]: 502,
    [ErrorCode.MCP_TIMEOUT]: 504,
    [ErrorCode.MCP_SERVER_ERROR]: 502,
    [ErrorCode.API_NOT_FOUND]: 404,
  };
  
  return mapping[errorCode] || 500;
}

// Helper function to get user-friendly error messages
function getErrorMessage(errorCode: ErrorCode): string {
  const messages: Record<ErrorCode, string> = {
    [ErrorCode.MCP_CONNECTION_FAILED]: 'Failed to connect to MCP server. Please check the server configuration.',
    [ErrorCode.MCP_PROCESS_SPAWN_FAILED]: 'Failed to start MCP server process. Please verify the command path and permissions.',
    [ErrorCode.MCP_PROTOCOL_ERROR]: 'MCP protocol error occurred during initialization. The server may not be compatible.',
    [ErrorCode.MCP_TIMEOUT]: 'Connection timeout. The MCP server did not respond within the expected time.',
    [ErrorCode.MCP_SERVER_ERROR]: 'MCP server returned an error. Please check the server logs.',
    [ErrorCode.API_NOT_FOUND]: 'Resource not found.',
  };
  
  return messages[errorCode] || 'An unexpected error occurred.';
}

/**
 * Get the ConnectionManager instance
 * This can be used by other modules to access the connection manager
 */
export function getConnectionManager(): ConnectionManager {
  return connectionManager;
}

