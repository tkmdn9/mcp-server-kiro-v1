import { MCPClient } from './client';
import { ServerConfig, MCPCapabilities, ConnectionStatus, MCPConnectionState } from '../types';

/**
 * ConnectionManager manages multiple MCP server connections
 * 
 * Features:
 * - Independent connection state management for each server
 * - Connection lifecycle management (connect/disconnect)
 * - Connection status tracking
 * - Client instance retrieval
 */
export class ConnectionManager {
  private connections: Map<string, MCPClient> = new Map();
  private connectionStates: Map<string, MCPConnectionState> = new Map();

  /**
   * Connect to an MCP server
   * 
   * @param config - Server configuration
   * @returns Connection state after connection attempt
   */
  async connect(config: ServerConfig): Promise<MCPConnectionState> {
    const serverId = config.id;

    // Check if already connected
    if (this.connections.has(serverId)) {
      const existingClient = this.connections.get(serverId)!;
      if (existingClient.isRunning()) {
        throw new Error(`Server ${serverId} is already connected`);
      }
      // Clean up stale connection
      this.disconnect(serverId);
    }

    // Initialize connection state
    this.connectionStates.set(serverId, {
      serverId,
      status: 'connecting',
      capabilities: null,
      error: null,
      connectedAt: null,
      lastActivity: new Date(),
    });

    const client = new MCPClient();
    this.connections.set(serverId, client);

    try {
      // Attempt connection
      const capabilities = await client.connect(config);

      // Update state on success
      const state: MCPConnectionState = {
        serverId,
        status: 'connected',
        capabilities,
        error: null,
        connectedAt: new Date(),
        lastActivity: new Date(),
      };
      this.connectionStates.set(serverId, state);

      return state;
    } catch (error) {
      // Update state on failure
      const errorMessage = error instanceof Error ? error.message : String(error);
      const state: MCPConnectionState = {
        serverId,
        status: 'error',
        capabilities: null,
        error: errorMessage,
        connectedAt: null,
        lastActivity: new Date(),
      };
      this.connectionStates.set(serverId, state);

      // Clean up failed connection
      this.connections.delete(serverId);

      throw error;
    }
  }

  /**
   * Disconnect from an MCP server
   * 
   * @param serverId - Server ID to disconnect
   */
  disconnect(serverId: string): void {
    const client = this.connections.get(serverId);
    if (client) {
      client.kill();
      this.connections.delete(serverId);
    }

    // Update connection state
    const currentState = this.connectionStates.get(serverId);
    if (currentState) {
      this.connectionStates.set(serverId, {
        ...currentState,
        status: 'disconnected',
        connectedAt: null,
        lastActivity: new Date(),
      });
    }
  }

  /**
   * Get an MCP client instance by server ID
   * 
   * @param serverId - Server ID
   * @returns MCP client instance or null if not connected
   */
  getClient(serverId: string): MCPClient | null {
    return this.connections.get(serverId) || null;
  }

  /**
   * Get connection status for a server
   * 
   * @param serverId - Server ID
   * @returns Connection status or 'disconnected' if not found
   */
  getStatus(serverId: string): ConnectionStatus {
    const state = this.connectionStates.get(serverId);
    return state?.status || 'disconnected';
  }

  /**
   * Get full connection state for a server
   * 
   * @param serverId - Server ID
   * @returns Connection state or null if not found
   */
  getConnectionState(serverId: string): MCPConnectionState | null {
    return this.connectionStates.get(serverId) || null;
  }

  /**
   * Get all connection states
   * 
   * @returns Array of all connection states
   */
  getAllConnections(): MCPConnectionState[] {
    return Array.from(this.connectionStates.values());
  }

  /**
   * Check if a server is connected
   * 
   * @param serverId - Server ID
   * @returns True if connected, false otherwise
   */
  isConnected(serverId: string): boolean {
    const client = this.connections.get(serverId);
    return client !== undefined && client.isRunning();
  }

  /**
   * Disconnect all servers and clean up
   */
  disconnectAll(): void {
    for (const serverId of this.connections.keys()) {
      this.disconnect(serverId);
    }
  }

  /**
   * Update last activity timestamp for a server
   * 
   * @param serverId - Server ID
   */
  updateActivity(serverId: string): void {
    const state = this.connectionStates.get(serverId);
    if (state) {
      state.lastActivity = new Date();
      this.connectionStates.set(serverId, state);
    }
  }
}
