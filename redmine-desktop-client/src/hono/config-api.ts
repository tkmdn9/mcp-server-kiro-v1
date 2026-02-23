// Server Configuration API endpoints
import { Hono } from 'hono';
import { ServerConfig, ErrorCode, APIResponse } from '../types';
import { createLogger } from './logger';
import { validateServerConfig } from './validation';

const logger = createLogger();

// In-memory storage for server configurations
// In a real implementation, this would be persisted via Tauri commands
let serverConfigs: ServerConfig[] = [];

// Create a sub-app for server configuration routes
export const configApi = new Hono();

/**
 * GET /api/servers
 * Retrieve all server configurations
 */
configApi.get('/', (c) => {
  logger.info('GET /api/servers - Retrieving all server configurations');
  
  return c.json<APIResponse<ServerConfig[]>>({
    success: true,
    data: serverConfigs,
  });
});

/**
 * POST /api/servers
 * Add a new server configuration
 */
configApi.post('/', async (c) => {
  try {
    const body = await c.req.json();
    logger.info('POST /api/servers - Adding new server configuration', { name: body.name });
    
    // Validate the configuration
    const validation = validateServerConfig(body);
    if (!validation.valid) {
      logger.warn('Server configuration validation failed', { errors: validation.errors });
      return c.json<APIResponse<never>>({
        success: false,
        error: {
          code: ErrorCode.CONFIG_VALIDATION_FAILED,
          message: 'Server configuration validation failed',
          details: validation.errors,
        },
      }, 400);
    }
    
    // Generate ID and timestamps if not provided
    const now = new Date().toISOString();
    const newConfig: ServerConfig = {
      id: body.id || crypto.randomUUID(),
      name: body.name,
      command: body.command,
      args: body.args || [],
      env: body.env || {},
      createdAt: now,
      updatedAt: now,
    };
    
    // Check for duplicate ID
    if (serverConfigs.some(config => config.id === newConfig.id)) {
      logger.warn('Server configuration with duplicate ID', { id: newConfig.id });
      return c.json<APIResponse<never>>({
        success: false,
        error: {
          code: ErrorCode.CONFIG_VALIDATION_FAILED,
          message: 'Server configuration with this ID already exists',
          details: { id: newConfig.id },
        },
      }, 400);
    }
    
    // Add to storage
    serverConfigs.push(newConfig);
    
    logger.info('Server configuration added successfully', { id: newConfig.id, name: newConfig.name });
    
    return c.json<APIResponse<ServerConfig>>({
      success: true,
      data: newConfig,
    }, 201);
  } catch (error) {
    logger.error('Failed to add server configuration', { error });
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_REQUEST_FAILED,
        message: 'Failed to add server configuration',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    }, 500);
  }
});

/**
 * PUT /api/servers/:id
 * Update an existing server configuration
 */
configApi.put('/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json();
    
    logger.info('PUT /api/servers/:id - Updating server configuration', { id, name: body.name });
    
    // Find the existing configuration
    const index = serverConfigs.findIndex(config => config.id === id);
    if (index === -1) {
      logger.warn('Server configuration not found', { id });
      return c.json<APIResponse<never>>({
        success: false,
        error: {
          code: ErrorCode.API_NOT_FOUND,
          message: 'Server configuration not found',
          details: { id },
        },
      }, 404);
    }
    
    // Validate the updated configuration
    const validation = validateServerConfig(body);
    if (!validation.valid) {
      logger.warn('Server configuration validation failed', { errors: validation.errors });
      return c.json<APIResponse<never>>({
        success: false,
        error: {
          code: ErrorCode.CONFIG_VALIDATION_FAILED,
          message: 'Server configuration validation failed',
          details: validation.errors,
        },
      }, 400);
    }
    
    // Update the configuration
    const existingConfig = serverConfigs[index];
    const updatedConfig: ServerConfig = {
      id: existingConfig.id, // Keep the original ID
      name: body.name,
      command: body.command,
      args: body.args || [],
      env: body.env || {},
      createdAt: existingConfig.createdAt, // Keep the original creation time
      updatedAt: new Date().toISOString(),
    };
    
    serverConfigs[index] = updatedConfig;
    
    logger.info('Server configuration updated successfully', { id, name: updatedConfig.name });
    
    return c.json<APIResponse<ServerConfig>>({
      success: true,
      data: updatedConfig,
    });
  } catch (error) {
    logger.error('Failed to update server configuration', { error });
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_REQUEST_FAILED,
        message: 'Failed to update server configuration',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
    }, 500);
  }
});

/**
 * DELETE /api/servers/:id
 * Delete a server configuration
 */
configApi.delete('/:id', (c) => {
  const id = c.req.param('id');
  
  logger.info('DELETE /api/servers/:id - Deleting server configuration', { id });
  
  // Find the configuration
  const index = serverConfigs.findIndex(config => config.id === id);
  if (index === -1) {
    logger.warn('Server configuration not found', { id });
    return c.json<APIResponse<never>>({
      success: false,
      error: {
        code: ErrorCode.API_NOT_FOUND,
        message: 'Server configuration not found',
        details: { id },
      },
    }, 404);
  }
  
  // Remove the configuration
  const deletedConfig = serverConfigs[index];
  serverConfigs.splice(index, 1);
  
  logger.info('Server configuration deleted successfully', { id, name: deletedConfig.name });
  
  return c.json<APIResponse<ServerConfig>>({
    success: true,
    data: deletedConfig,
  });
});

/**
 * Initialize server configurations from storage
 * This should be called when the server starts
 */
export function initializeServerConfigs(configs: ServerConfig[]): void {
  serverConfigs = configs;
  logger.info('Server configurations initialized', { count: configs.length });
}

/**
 * Get current server configurations
 * This can be used to persist configurations to storage
 */
export function getServerConfigs(): ServerConfig[] {
  return serverConfigs;
}
