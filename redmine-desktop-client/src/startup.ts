/**
 * Application startup module
 * Handles initialization of Hono server and configuration loading
 */

import { startServer } from './hono/server';
import { initializeServerConfigs } from './hono/config-api';
import { logger } from './hono/logger';

export interface StartupResult {
  success: boolean;
  port?: number;
  error?: string;
  close?: () => Promise<void>;
}

/**
 * Initialize the application
 * - Loads configuration
 * - Starts Hono server
 * - Returns startup result
 */
export async function initializeApp(port: number = 3000): Promise<StartupResult> {
  try {
    logger.info('Initializing application');
    
    // Load server configurations
    logger.info('Loading server configurations');
    await initializeServerConfigs();
    
    // Start Hono server
    logger.info(`Starting Hono server on port ${port}`);
    const server = await startServer(port);
    
    logger.info('Application initialized successfully');
    
    return {
      success: true,
      port: server.port,
      close: server.close,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.error('Application initialization failed', { error: errorMessage });
    
    return {
      success: false,
      error: errorMessage,
    };
  }
}

/**
 * Shutdown the application gracefully
 * - Disconnects all MCP connections
 * - Stops Hono server
 */
export async function shutdownApp(closeServer?: () => Promise<void>): Promise<void> {
  try {
    logger.info('Shutting down application');
    
    // Disconnect all MCP connections
    const { getConnectionManager } = await import('./hono/mcp-api');
    const connectionManager = getConnectionManager();
    connectionManager.disconnectAll();
    logger.info('All MCP connections closed');
    
    // Stop Hono server
    if (closeServer) {
      await closeServer();
      logger.info('Hono server stopped');
    }
    
    logger.info('Application shutdown complete');
  } catch (error) {
    logger.error('Error during shutdown', { error });
    throw error;
  }
}
