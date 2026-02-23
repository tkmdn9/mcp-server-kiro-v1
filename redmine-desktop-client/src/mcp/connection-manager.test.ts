import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { ConnectionManager } from './connection-manager';
import { MCPClient } from './client';
import { ServerConfig } from '../types';

// Mock the MCPClient
vi.mock('./client', () => {
  const MockMCPClient = vi.fn();
  MockMCPClient.prototype.connect = vi.fn();
  MockMCPClient.prototype.kill = vi.fn();
  MockMCPClient.prototype.isRunning = vi.fn();
  
  return {
    MCPClient: MockMCPClient,
  };
});

describe('ConnectionManager', () => {
  let manager: ConnectionManager;
  let mockConfig: ServerConfig;

  beforeEach(() => {
    manager = new ConnectionManager();
    mockConfig = {
      id: 'test-server-1',
      name: 'Test Server',
      command: 'python',
      args: ['-m', 'test_server'],
      env: { API_KEY: 'test-key' },
    };
    vi.clearAllMocks();
  });

  afterEach(() => {
    manager.disconnectAll();
  });

  describe('connect', () => {
    it('should successfully connect to a server', async () => {
      const mockCapabilities = {
        tools: [{ name: 'test_tool', description: 'Test', inputSchema: { type: 'object' } }],
        resources: [],
        prompts: [],
      };

      // Mock successful connection
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue(mockCapabilities);
      vi.mocked(mockClient.isRunning).mockReturnValue(true);

      const state = await manager.connect(mockConfig);

      expect(state.serverId).toBe(mockConfig.id);
      expect(state.status).toBe('connected');
      expect(state.capabilities).toEqual(mockCapabilities);
      expect(state.error).toBeNull();
      expect(state.connectedAt).toBeInstanceOf(Date);
    });

    it('should set status to connecting before connection attempt', async () => {
      const mockClient = new MCPClient();
      
      // Create a promise that we can control
      let resolveConnect: (value: any) => void;
      const connectPromise = new Promise((resolve) => {
        resolveConnect = resolve;
      });
      
      vi.mocked(mockClient.connect).mockReturnValue(connectPromise as any);

      // Start connection (don't await)
      const connectionPromise = manager.connect(mockConfig);

      // Check status is connecting
      const status = manager.getStatus(mockConfig.id);
      expect(status).toBe('connecting');

      // Resolve the connection
      resolveConnect!({
        tools: [],
        resources: [],
        prompts: [],
      });

      await connectionPromise;
    });

    it('should handle connection failure', async () => {
      const mockClient = new MCPClient();
      const errorMessage = 'Connection failed';
      vi.mocked(mockClient.connect).mockRejectedValue(new Error(errorMessage));

      await expect(manager.connect(mockConfig)).rejects.toThrow(errorMessage);

      const state = manager.getConnectionState(mockConfig.id);
      expect(state?.status).toBe('error');
      expect(state?.error).toBe(errorMessage);
      expect(state?.capabilities).toBeNull();
    });

    it('should throw error if already connected', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });
      vi.mocked(mockClient.isRunning).mockReturnValue(true);

      await manager.connect(mockConfig);

      await expect(manager.connect(mockConfig)).rejects.toThrow('already connected');
    });

    it('should clean up stale connection before reconnecting', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });
      
      // First connection
      vi.mocked(mockClient.isRunning).mockReturnValue(true);
      await manager.connect(mockConfig);

      // Simulate process died
      vi.mocked(mockClient.isRunning).mockReturnValue(false);

      // Second connection should succeed
      await manager.connect(mockConfig);

      expect(mockClient.kill).toHaveBeenCalled();
    });
  });

  describe('disconnect', () => {
    it('should disconnect a connected server', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });
      vi.mocked(mockClient.isRunning).mockReturnValue(true);

      await manager.connect(mockConfig);
      manager.disconnect(mockConfig.id);

      expect(mockClient.kill).toHaveBeenCalled();
      expect(manager.getStatus(mockConfig.id)).toBe('disconnected');
      expect(manager.getClient(mockConfig.id)).toBeNull();
    });

    it('should handle disconnecting non-existent server', () => {
      expect(() => manager.disconnect('non-existent')).not.toThrow();
    });

    it('should update connection state to disconnected', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });

      await manager.connect(mockConfig);
      manager.disconnect(mockConfig.id);

      const state = manager.getConnectionState(mockConfig.id);
      expect(state?.status).toBe('disconnected');
      expect(state?.connectedAt).toBeNull();
    });
  });

  describe('getClient', () => {
    it('should return client for connected server', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });

      await manager.connect(mockConfig);
      const client = manager.getClient(mockConfig.id);

      expect(client).toBeInstanceOf(MCPClient);
      expect(client).not.toBeNull();
    });

    it('should return null for non-existent server', () => {
      const client = manager.getClient('non-existent');
      expect(client).toBeNull();
    });

    it('should return null after disconnection', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });

      await manager.connect(mockConfig);
      manager.disconnect(mockConfig.id);

      const client = manager.getClient(mockConfig.id);
      expect(client).toBeNull();
    });
  });

  describe('getStatus', () => {
    it('should return connected status for connected server', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });

      await manager.connect(mockConfig);
      expect(manager.getStatus(mockConfig.id)).toBe('connected');
    });

    it('should return disconnected for non-existent server', () => {
      expect(manager.getStatus('non-existent')).toBe('disconnected');
    });

    it('should return error status after connection failure', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockRejectedValue(new Error('Failed'));

      await expect(manager.connect(mockConfig)).rejects.toThrow();
      expect(manager.getStatus(mockConfig.id)).toBe('error');
    });
  });

  describe('getAllConnections', () => {
    it('should return empty array when no connections', () => {
      const connections = manager.getAllConnections();
      expect(connections).toEqual([]);
    });

    it('should return all connection states', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });

      const config2: ServerConfig = {
        ...mockConfig,
        id: 'test-server-2',
        name: 'Test Server 2',
      };

      await manager.connect(mockConfig);
      await manager.connect(config2);

      const connections = manager.getAllConnections();
      expect(connections).toHaveLength(2);
      expect(connections.map(c => c.serverId)).toContain(mockConfig.id);
      expect(connections.map(c => c.serverId)).toContain(config2.id);
    });

    it('should include disconnected servers in the list', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });

      await manager.connect(mockConfig);
      manager.disconnect(mockConfig.id);

      const connections = manager.getAllConnections();
      expect(connections).toHaveLength(1);
      expect(connections[0].status).toBe('disconnected');
    });
  });

  describe('isConnected', () => {
    it('should return true for connected server', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });
      vi.mocked(mockClient.isRunning).mockReturnValue(true);

      await manager.connect(mockConfig);
      expect(manager.isConnected(mockConfig.id)).toBe(true);
    });

    it('should return false for disconnected server', () => {
      expect(manager.isConnected('non-existent')).toBe(false);
    });

    it('should return false after disconnection', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });
      vi.mocked(mockClient.isRunning).mockReturnValue(true);

      await manager.connect(mockConfig);
      
      vi.mocked(mockClient.isRunning).mockReturnValue(false);
      manager.disconnect(mockConfig.id);

      expect(manager.isConnected(mockConfig.id)).toBe(false);
    });
  });

  describe('disconnectAll', () => {
    it('should disconnect all servers', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });

      const config2: ServerConfig = {
        ...mockConfig,
        id: 'test-server-2',
        name: 'Test Server 2',
      };

      await manager.connect(mockConfig);
      await manager.connect(config2);

      manager.disconnectAll();

      expect(manager.getClient(mockConfig.id)).toBeNull();
      expect(manager.getClient(config2.id)).toBeNull();
      expect(mockClient.kill).toHaveBeenCalledTimes(2);
    });

    it('should handle empty connection list', () => {
      expect(() => manager.disconnectAll()).not.toThrow();
    });
  });

  describe('connection independence', () => {
    it('should maintain independent connection states', async () => {
      const mockClient1 = new MCPClient();
      const mockClient2 = new MCPClient();
      
      vi.mocked(mockClient1.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });
      
      const config2: ServerConfig = {
        ...mockConfig,
        id: 'test-server-2',
        name: 'Test Server 2',
      };

      // Connect first server successfully
      await manager.connect(mockConfig);
      expect(manager.getStatus(mockConfig.id)).toBe('connected');

      // Fail to connect second server
      vi.mocked(mockClient2.connect).mockRejectedValue(new Error('Connection failed'));
      await expect(manager.connect(config2)).rejects.toThrow();

      // First server should still be connected
      expect(manager.getStatus(mockConfig.id)).toBe('connected');
      expect(manager.getStatus(config2.id)).toBe('error');
    });

    it('should allow disconnecting one server without affecting others', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });
      vi.mocked(mockClient.isRunning).mockReturnValue(true);

      const config2: ServerConfig = {
        ...mockConfig,
        id: 'test-server-2',
        name: 'Test Server 2',
      };

      await manager.connect(mockConfig);
      await manager.connect(config2);

      manager.disconnect(mockConfig.id);

      expect(manager.isConnected(mockConfig.id)).toBe(false);
      expect(manager.isConnected(config2.id)).toBe(true);
    });
  });

  describe('updateActivity', () => {
    it('should update last activity timestamp', async () => {
      const mockClient = new MCPClient();
      vi.mocked(mockClient.connect).mockResolvedValue({
        tools: [],
        resources: [],
        prompts: [],
      });

      await manager.connect(mockConfig);
      
      const stateBefore = manager.getConnectionState(mockConfig.id);
      const timeBefore = stateBefore?.lastActivity;

      // Wait a bit
      await new Promise(resolve => setTimeout(resolve, 10));

      manager.updateActivity(mockConfig.id);

      const stateAfter = manager.getConnectionState(mockConfig.id);
      const timeAfter = stateAfter?.lastActivity;

      expect(timeAfter).not.toEqual(timeBefore);
      expect(timeAfter!.getTime()).toBeGreaterThan(timeBefore!.getTime());
    });

    it('should handle updating activity for non-existent server', () => {
      expect(() => manager.updateActivity('non-existent')).not.toThrow();
    });
  });
});
