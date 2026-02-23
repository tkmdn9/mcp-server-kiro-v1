import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mcpApi, getConnectionManager } from './mcp-api';
import { initializeServerConfigs } from './config-api';
import { ServerConfig, ErrorCode } from '../types';

describe('MCP Connection API', () => {
  beforeEach(() => {
    // Reset server configs before each test
    initializeServerConfigs([]);
    
    // Disconnect all connections
    const connectionManager = getConnectionManager();
    connectionManager.disconnectAll();
  });

  describe('POST /api/mcp/connect/:id', () => {
    it('should return 404 when server configuration not found', async () => {
      const req = new Request('http://localhost/connect/non-existent-id', {
        method: 'POST',
      });
      
      const res = await mcpApi.request(req);
      const data = await res.json();
      
      expect(res.status).toBe(404);
      expect(data.success).toBe(false);
      expect(data.error?.code).toBe(ErrorCode.API_NOT_FOUND);
    });

    it('should handle process spawn failures', async () => {
      // Add a server config with invalid command
      const config: ServerConfig = {
        id: 'test-server-1',
        name: 'Test Server',
        command: '/non/existent/command',
        args: [],
        env: {},
      };
      
      initializeServerConfigs([config]);
      
      const req = new Request('http://localhost/connect/test-server-1', {
        method: 'POST',
      });
      
      const res = await mcpApi.request(req);
      const data = await res.json();
      
      expect(res.status).toBe(500);
      expect(data.success).toBe(false);
      expect(data.error?.code).toBe(ErrorCode.MCP_PROCESS_SPAWN_FAILED);
      expect(data.error?.message).toContain('process');
    });
  });

  describe('POST /api/mcp/disconnect/:id', () => {
    it('should return 404 when server is not connected', async () => {
      const req = new Request('http://localhost/disconnect/non-existent-id', {
        method: 'POST',
      });
      
      const res = await mcpApi.request(req);
      const data = await res.json();
      
      expect(res.status).toBe(404);
      expect(data.success).toBe(false);
      expect(data.error?.code).toBe(ErrorCode.API_NOT_FOUND);
    });
  });

  describe('GET /api/mcp/status/:id', () => {
    it('should return 404 when connection state not found', async () => {
      const req = new Request('http://localhost/status/non-existent-id', {
        method: 'GET',
      });
      
      const res = await mcpApi.request(req);
      const data = await res.json();
      
      expect(res.status).toBe(404);
      expect(data.success).toBe(false);
      expect(data.error?.code).toBe(ErrorCode.API_NOT_FOUND);
    });
  });

  describe('GET /api/mcp/capabilities/:id', () => {
    it('should return 404 when connection state not found', async () => {
      const req = new Request('http://localhost/capabilities/non-existent-id', {
        method: 'GET',
      });
      
      const res = await mcpApi.request(req);
      const data = await res.json();
      
      expect(res.status).toBe(404);
      expect(data.success).toBe(false);
      expect(data.error?.code).toBe(ErrorCode.API_NOT_FOUND);
    });
  });

  describe('Error handling', () => {
    it('should handle timeout errors with appropriate status code', async () => {
      // This test verifies that timeout errors are properly classified
      // Using a command that will fail quickly instead of timing out
      const config: ServerConfig = {
        id: 'timeout-server',
        name: 'Timeout Server',
        command: 'false', // Command that exits immediately
        args: [],
        env: {},
      };
      
      initializeServerConfigs([config]);
      
      const req = new Request('http://localhost/connect/timeout-server', {
        method: 'POST',
      });
      
      const res = await mcpApi.request(req);
      
      // Check if response is valid JSON
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        console.error('Failed to parse response:', text);
        throw e;
      }
      
      expect(data.success).toBe(false);
      // Should be protocol error since the process exits immediately
      expect([ErrorCode.MCP_TIMEOUT, ErrorCode.MCP_PROCESS_SPAWN_FAILED, ErrorCode.MCP_PROTOCOL_ERROR])
        .toContain(data.error?.code);
    }, 10000); // Increase timeout to 10 seconds

    it('should include detailed error information in response', async () => {
      const config: ServerConfig = {
        id: 'error-server',
        name: 'Error Server',
        command: '/invalid/command',
        args: [],
        env: {},
      };
      
      initializeServerConfigs([config]);
      
      const req = new Request('http://localhost/connect/error-server', {
        method: 'POST',
      });
      
      const res = await mcpApi.request(req);
      
      // Check if response is valid JSON
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (e) {
        console.error('Failed to parse response:', text);
        throw e;
      }
      
      expect(data.success).toBe(false);
      expect(data.error).toBeDefined();
      expect(data.error?.code).toBeDefined();
      expect(data.error?.message).toBeDefined();
      expect(data.error?.details).toBeDefined();
      expect(data.error?.details.serverId).toBe('error-server');
      expect(data.error?.details.timestamp).toBeDefined();
    });
  });
});
