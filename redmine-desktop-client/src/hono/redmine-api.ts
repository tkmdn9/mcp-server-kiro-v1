// Redmine Data Access API endpoints
import { Hono } from 'hono';
import { getConnectionManager } from './mcp-api';
import { ErrorCode, APIResponse } from '../types';
import { createLogger } from './logger';
import { DataCache, createTicketListCacheKey, createTicketDetailCacheKey, createProjectsCacheKey, createUsersCacheKey } from '../utils/cache';
import { executeParallel } from '../utils/parallel';

const logger = createLogger();

// Create caches with 5-minute TTL
const ticketListCache = new DataCache<any>(300); // 5 minutes
const ticketDetailCache = new DataCache<any>(300);
const projectsCache = new DataCache<any>(300);
const usersCache = new DataCache<any>(300);

// Create a sub-app for Redmine data routes
export const redmineApi = new Hono();

/**
 * POST /api/cache/invalidate
 * Invalidate cache for a specific server or all caches
 * 
 * Body:
 * - server_id: (optional) Server ID to invalidate cache for
 * - type: (optional) Cache type to invalidate ('tickets', 'projects', 'users', 'all')
 */
redmineApi.post('/cache/invalidate', async (c) => {
  const body = await c.req.json();
  const serverId = body.server_id;
  const type = body.type || 'all';

  logger.info('POST /api/cache/invalidate', { serverId, type });

  if (type === 'all' || type === 'tickets') {
    if (serverId) {
      ticketListCache.invalidatePattern(new RegExp(`^tickets:${serverId}:`));
      ticketDetailCache.invalidatePattern(new RegExp(`^ticket:${serverId}:`));
    } else {
      ticketListCache.clear();
      ticketDetailCache.clear();
    }
  }

  if (type === 'all' || type === 'projects') {
    if (serverId) {
      projectsCache.invalidate(createProjectsCacheKey(serverId));
    } else {
      projectsCache.clear();
    }
  }

  if (type === 'all' || type === 'users') {
    if (serverId) {
      usersCache.invalidate(createUsersCacheKey(serverId));
    } else {
      usersCache.clear();
    }
  }

  return c.json<APIResponse<any>>({
    success: true,
    data: { message: 'Cache invalidated successfully' },
  });
});

/**
 * GET /api/dashboard
 * Fetch dashboard data (tickets, projects, users) in parallel
 * This demonstrates parallel MCP tool calls for performance optimization
 * 
 * Query parameters:
 * - server_id: (required) MCP server ID
 */
redmineApi.get('/dashboard', async (c) => {
  const serverId = c.req.query('server_id');

  logger.info('GET /api/dashboard - Fetching dashboard data', { serverId });

  // Validate required parameters
  if (!serverId) {
    logger.warn('Missing required parameter: server_id');
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_VALIDATION_FAILED,
        message: 'Missing required parameter: server_id',
      },
    }, 400);
  }

  try {
    const connectionManager = getConnectionManager();
    const client = connectionManager.getClient(serverId);

    if (!client || !client.isRunning()) {
      logger.warn('MCP server not connected', { serverId });
      return c.json<APIResponse<never>>({
        success: false,
        error: {
          code: ErrorCode.MCP_CONNECTION_FAILED,
          message: 'MCP server is not connected. Please connect first.',
          details: { serverId },
        },
      }, 400);
    }

    // Execute multiple tool calls in parallel
    logger.info('Executing parallel MCP tool calls', { serverId });
    const results = await executeParallel(client, [
      { name: 'list_issues', args: { limit: 10 } },
      { name: 'list_projects', args: {} },
      { name: 'list_users', args: {} },
    ]);

    // Process results
    const [ticketsResult, projectsResult, usersResult] = results;

    const dashboardData: any = {};

    if (ticketsResult.success) {
      dashboardData.recentTickets = parseMCPResponse(ticketsResult.data);
    } else {
      dashboardData.recentTickets = { error: ticketsResult.error };
    }

    if (projectsResult.success) {
      dashboardData.projects = parseMCPResponse(projectsResult.data);
    } else {
      dashboardData.projects = { error: projectsResult.error };
    }

    if (usersResult.success) {
      dashboardData.users = parseMCPResponse(usersResult.data);
    } else {
      dashboardData.users = { error: usersResult.error };
    }

    logger.info('Successfully fetched dashboard data', { serverId });

    return c.json<APIResponse<any>>({
      success: true,
      data: dashboardData,
    });
  } catch (error) {
    logger.error('Failed to fetch dashboard data', { serverId, error });

    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorCode = determineErrorCode(errorMessage);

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
    }, getHttpStatusCode(errorCode));
  }
});

/**
 * Export cache instances for testing
 */
export function getCaches() {
  return {
    ticketListCache,
    ticketDetailCache,
    projectsCache,
    usersCache,
  };
}

/**
 * GET /api/tickets
 * List tickets from a connected MCP server
 * 
 * Query parameters:
 * - server_id: (required) MCP server ID
 * - project_id: (optional) Filter by project ID
 * - status_id: (optional) Filter by status ID
 * - limit: (optional) Number of tickets to return (default: 25)
 * - offset: (optional) Offset for pagination (default: 0)
 */
redmineApi.get('/tickets', async (c) => {
  const serverId = c.req.query('server_id');
  const projectId = c.req.query('project_id');
  const statusId = c.req.query('status_id');
  const limit = c.req.query('limit') || '25';
  const offset = c.req.query('offset') || '0';

  logger.info('GET /api/tickets - Fetching tickets', {
    serverId,
    projectId,
    statusId,
    limit,
    offset,
  });

  // Validate required parameters
  if (!serverId) {
    logger.warn('Missing required parameter: server_id');
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_VALIDATION_FAILED,
        message: 'Missing required parameter: server_id',
      },
    }, 400);
  }

  try {
    const connectionManager = getConnectionManager();
    const client = connectionManager.getClient(serverId);

    if (!client || !client.isRunning()) {
      logger.warn('MCP server not connected', { serverId });
      return c.json<APIResponse<never>>({
        success: false,
        error: {
          code: ErrorCode.MCP_CONNECTION_FAILED,
          message: 'MCP server is not connected. Please connect first.',
          details: { serverId },
        },
      }, 400);
    }

    // Build arguments for list_issues tool
    const args: Record<string, any> = {
      limit: parseInt(limit, 10),
      offset: parseInt(offset, 10),
    };

    if (projectId) {
      args.project_id = parseInt(projectId, 10);
    }

    if (statusId) {
      args.status_id = statusId;
    }

    // Check cache first
    const cacheKey = createTicketListCacheKey(serverId, {
      status: statusId,
      priority: undefined,
      project_id: projectId ? parseInt(projectId, 10) : undefined,
    });

    const cached = ticketListCache.get(cacheKey);
    if (cached) {
      logger.info('Returning cached tickets', { serverId, cacheKey });
      return c.json<APIResponse<any>>({
        success: true,
        data: cached,
      });
    }

    // Call MCP tool
    logger.info('Calling MCP tool: list_issues', { serverId, args });
    const response = await client.callTool('list_issues', args);

    // Parse MCP response
    const tickets = parseMCPResponse(response);

    // Check for Redmine errors BEFORE caching
    if (typeof tickets === 'string' && tickets.startsWith('Error:')) {
      handleRedmineError(tickets);
    }

    // Cache the result (only successful responses reach here)
    ticketListCache.set(cacheKey, tickets);

    logger.info('Successfully fetched tickets', {
      serverId,
      count: tickets.issues?.length || 0,
    });

    return c.json<APIResponse<any>>({
      success: true,
      data: tickets,
    });
  } catch (error) {
    logger.error('Failed to fetch tickets', { serverId, error });

    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorCode = determineErrorCode(errorMessage);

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
    }, getHttpStatusCode(errorCode));
  }
});

/**
 * GET /api/tickets/:id
 * Get ticket details by ID
 * 
 * Query parameters:
 * - server_id: (required) MCP server ID
 */
redmineApi.get('/tickets/:id', async (c) => {
  const ticketId = c.req.param('id');
  const serverId = c.req.query('server_id');

  logger.info('GET /api/tickets/:id - Fetching ticket details', {
    ticketId,
    serverId,
  });

  // Validate required parameters
  if (!serverId) {
    logger.warn('Missing required parameter: server_id');
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_VALIDATION_FAILED,
        message: 'Missing required parameter: server_id',
      },
    }, 400);
  }

  if (!ticketId || isNaN(parseInt(ticketId, 10))) {
    logger.warn('Invalid ticket ID', { ticketId });
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_VALIDATION_FAILED,
        message: 'Invalid ticket ID',
      },
    }, 400);
  }

  try {
    const connectionManager = getConnectionManager();
    const client = connectionManager.getClient(serverId);

    if (!client || !client.isRunning()) {
      logger.warn('MCP server not connected', { serverId });
      return c.json<APIResponse<never>>({
        success: false,
        error: {
          code: ErrorCode.MCP_CONNECTION_FAILED,
          message: 'MCP server is not connected. Please connect first.',
          details: { serverId },
        },
      }, 400);
    }

    // Check cache first
    const cacheKey = createTicketDetailCacheKey(serverId, parseInt(ticketId, 10));
    const cached = ticketDetailCache.get(cacheKey);
    if (cached) {
      logger.info('Returning cached ticket details', { serverId, ticketId, cacheKey });
      return c.json<APIResponse<any>>({
        success: true,
        data: cached,
      });
    }

    // Call MCP tool
    const args = { issue_id: parseInt(ticketId, 10) };
    logger.info('Calling MCP tool: get_issue', { serverId, args });
    const response = await client.callTool('get_issue', args);

    // Parse MCP response
    const ticket = parseMCPResponse(response);

    // Check for Redmine errors BEFORE caching
    if (typeof ticket === 'string' && ticket.startsWith('Error:')) {
      handleRedmineError(ticket);
    }

    // Cache the result (only successful responses reach here)
    ticketDetailCache.set(cacheKey, ticket);

    logger.info('Successfully fetched ticket details', {
      serverId,
      ticketId,
    });

    return c.json<APIResponse<any>>({
      success: true,
      data: ticket,
    });
  } catch (error) {
    logger.error('Failed to fetch ticket details', { serverId, ticketId, error });

    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorCode = determineErrorCode(errorMessage);

    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: errorCode,
        message: getErrorMessage(errorCode),
        details: {
          originalError: errorMessage,
          serverId,
          ticketId,
          timestamp: new Date().toISOString(),
        },
      },
    }, getHttpStatusCode(errorCode));
  }
});

/**
 * GET /api/projects
 * List projects from a connected MCP server
 * 
 * Query parameters:
 * - server_id: (required) MCP server ID
 */
redmineApi.get('/projects', async (c) => {
  const serverId = c.req.query('server_id');

  logger.info('GET /api/projects - Fetching projects', { serverId });

  // Validate required parameters
  if (!serverId) {
    logger.warn('Missing required parameter: server_id');
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_VALIDATION_FAILED,
        message: 'Missing required parameter: server_id',
      },
    }, 400);
  }

  try {
    const connectionManager = getConnectionManager();
    const client = connectionManager.getClient(serverId);

    if (!client || !client.isRunning()) {
      logger.warn('MCP server not connected', { serverId });
      return c.json<APIResponse<never>>({
        success: false,
        error: {
          code: ErrorCode.MCP_CONNECTION_FAILED,
          message: 'MCP server is not connected. Please connect first.',
          details: { serverId },
        },
      }, 400);
    }

    // Call MCP tool
    logger.info('Calling MCP tool: list_projects', { serverId });
    const response = await client.callTool('list_projects', {});

    // Parse MCP response
    const projects = parseMCPResponse(response);

    // Check for Redmine errors
    if (typeof projects === 'string' && projects.startsWith('Error:')) {
      handleRedmineError(projects);
    }

    logger.info('Successfully fetched projects', {
      serverId,
      count: projects.projects?.length || 0,
    });

    return c.json<APIResponse<any>>({
      success: true,
      data: projects,
    });
  } catch (error) {
    logger.error('Failed to fetch projects', { serverId, error });

    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorCode = determineErrorCode(errorMessage);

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
    }, getHttpStatusCode(errorCode));
  }
});

/**
 * GET /api/users
 * List users from a connected MCP server
 * 
 * Query parameters:
 * - server_id: (required) MCP server ID
 */
redmineApi.get('/users', async (c) => {
  const serverId = c.req.query('server_id');

  logger.info('GET /api/users - Fetching users', { serverId });

  // Validate required parameters
  if (!serverId) {
    logger.warn('Missing required parameter: server_id');
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_VALIDATION_FAILED,
        message: 'Missing required parameter: server_id',
      },
    }, 400);
  }

  try {
    const connectionManager = getConnectionManager();
    const client = connectionManager.getClient(serverId);

    if (!client || !client.isRunning()) {
      logger.warn('MCP server not connected', { serverId });
      return c.json<APIResponse<never>>({
        success: false,
        error: {
          code: ErrorCode.MCP_CONNECTION_FAILED,
          message: 'MCP server is not connected. Please connect first.',
          details: { serverId },
        },
      }, 400);
    }

    // Call MCP tool
    logger.info('Calling MCP tool: list_users', { serverId });
    const response = await client.callTool('list_users', {});

    // Parse MCP response
    const users = parseMCPResponse(response);

    // Check for Redmine errors
    if (typeof users === 'string' && users.startsWith('Error:')) {
      handleRedmineError(users);
    }

    logger.info('Successfully fetched users', {
      serverId,
      count: users.users?.length || 0,
    });

    return c.json<APIResponse<any>>({
      success: true,
      data: users,
    });
  } catch (error) {
    logger.error('Failed to fetch users', { serverId, error });

    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorCode = determineErrorCode(errorMessage);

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
    }, getHttpStatusCode(errorCode));
  }
});

/**
 * GET /api/users/:id
 * Get user details by ID
 * 
 * Query parameters:
 * - server_id: (required) MCP server ID
 */
redmineApi.get('/users/:id', async (c) => {
  const userId = c.req.param('id');
  const serverId = c.req.query('server_id');

  logger.info('GET /api/users/:id - Fetching user details', {
    userId,
    serverId,
  });

  // Validate required parameters
  if (!serverId) {
    logger.warn('Missing required parameter: server_id');
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_VALIDATION_FAILED,
        message: 'Missing required parameter: server_id',
      },
    }, 400);
  }

  if (!userId || isNaN(parseInt(userId, 10))) {
    logger.warn('Invalid user ID', { userId });
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_VALIDATION_FAILED,
        message: 'Invalid user ID',
      },
    }, 400);
  }

  try {
    const connectionManager = getConnectionManager();
    const client = connectionManager.getClient(serverId);

    if (!client || !client.isRunning()) {
      logger.warn('MCP server not connected', { serverId });
      return c.json<APIResponse<never>>({
        success: false,
        error: {
          code: ErrorCode.MCP_CONNECTION_FAILED,
          message: 'MCP server is not connected. Please connect first.',
          details: { serverId },
        },
      }, 400);
    }

    // Call MCP tool
    const args = { user_id: parseInt(userId, 10) };
    logger.info('Calling MCP tool: get_user', { serverId, args });
    const response = await client.callTool('get_user', args);

    // Parse MCP response
    const user = parseMCPResponse(response);

    // Check for Redmine errors
    if (typeof user === 'string' && user.startsWith('Error:')) {
      handleRedmineError(user);
    }

    logger.info('Successfully fetched user details', {
      serverId,
      userId,
    });

    return c.json<APIResponse<any>>({
      success: true,
      data: user,
    });
  } catch (error) {
    logger.error('Failed to fetch user details', { serverId, userId, error });

    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorCode = determineErrorCode(errorMessage);

    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: errorCode,
        message: getErrorMessage(errorCode),
        details: {
          originalError: errorMessage,
          serverId,
          userId,
          timestamp: new Date().toISOString(),
        },
      },
    }, getHttpStatusCode(errorCode));
  }
});

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Parse MCP response content
 * MCP responses are wrapped in a content array with type and text fields
 */
function parseMCPResponse(response: any): any {
  if (!response) {
    throw new Error('Empty MCP response');
  }

  // MCP tool responses have a content array
  if (response.content && Array.isArray(response.content)) {
    // Find the first text content
    const textContent = response.content.find((item: any) => item.type === 'text');
    if (textContent && textContent.text) {
      try {
        return JSON.parse(textContent.text);
      } catch (error) {
        // If not JSON, return as-is (might be an error message)
        return textContent.text;
      }
    }
  }

  // If response is already parsed, return as-is
  return response;
}

/**
 * Handle Redmine API errors
 * Throws appropriate ApplicationError based on error message
 */
function handleRedmineError(errorText: string): never {
  const errorMessage = errorText.substring(7); // Remove "Error: " prefix

  if (errorMessage.includes('Authentication failed') || errorMessage.includes('401')) {
    throw new Error(`REDMINE_AUTH_FAILED: ${errorMessage}`);
  }

  if (errorMessage.includes('Permission denied') || errorMessage.includes('403')) {
    throw new Error(`REDMINE_PERMISSION_DENIED: ${errorMessage}`);
  }

  if (errorMessage.includes('not found') || errorMessage.includes('404')) {
    throw new Error(`REDMINE_NOT_FOUND: ${errorMessage}`);
  }

  if (errorMessage.includes('Connection failed') || errorMessage.includes('connection')) {
    throw new Error(`REDMINE_CONNECTION_FAILED: ${errorMessage}`);
  }

  // Generic error
  throw new Error(`REDMINE_ERROR: ${errorMessage}`);
}

/**
 * Determine error code from error message
 */
function determineErrorCode(errorMessage: string): ErrorCode {
  if (errorMessage.includes('REDMINE_AUTH_FAILED')) {
    return ErrorCode.REDMINE_AUTH_FAILED;
  }
  if (errorMessage.includes('REDMINE_PERMISSION_DENIED')) {
    return ErrorCode.REDMINE_PERMISSION_DENIED;
  }
  if (errorMessage.includes('REDMINE_NOT_FOUND')) {
    return ErrorCode.REDMINE_NOT_FOUND;
  }
  if (errorMessage.includes('REDMINE_CONNECTION_FAILED')) {
    return ErrorCode.REDMINE_CONNECTION_FAILED;
  }
  if (errorMessage.includes('timeout')) {
    return ErrorCode.MCP_TIMEOUT;
  }
  if (errorMessage.includes('not connected') || errorMessage.includes('not running')) {
    return ErrorCode.MCP_CONNECTION_FAILED;
  }

  return ErrorCode.API_REQUEST_FAILED;
}

/**
 * Get user-friendly error message
 */
function getErrorMessage(errorCode: ErrorCode): string {
  const messages: Record<ErrorCode, string> = {
    [ErrorCode.REDMINE_AUTH_FAILED]: 'Redmine authentication failed. Please check your API key.',
    [ErrorCode.REDMINE_PERMISSION_DENIED]: 'Permission denied. You do not have access to this resource.',
    [ErrorCode.REDMINE_NOT_FOUND]: 'Resource not found.',
    [ErrorCode.REDMINE_CONNECTION_FAILED]: 'Cannot connect to Redmine server. Please check the URL.',
    [ErrorCode.MCP_CONNECTION_FAILED]: 'MCP server is not connected.',
    [ErrorCode.MCP_TIMEOUT]: 'Request timeout. The operation took too long.',
    [ErrorCode.API_REQUEST_FAILED]: 'Request failed.',
    [ErrorCode.API_VALIDATION_FAILED]: 'Invalid request parameters.',
  };

  return messages[errorCode] || 'An unexpected error occurred.';
}

/**
 * Map error codes to HTTP status codes
 */
function getHttpStatusCode(errorCode: ErrorCode): number {
  const mapping: Record<ErrorCode, number> = {
    [ErrorCode.REDMINE_AUTH_FAILED]: 401,
    [ErrorCode.REDMINE_PERMISSION_DENIED]: 403,
    [ErrorCode.REDMINE_NOT_FOUND]: 404,
    [ErrorCode.REDMINE_CONNECTION_FAILED]: 502,
    [ErrorCode.MCP_CONNECTION_FAILED]: 400,
    [ErrorCode.MCP_TIMEOUT]: 504,
    [ErrorCode.API_REQUEST_FAILED]: 500,
    [ErrorCode.API_VALIDATION_FAILED]: 400,
  };

  return mapping[errorCode] || 500;
}
