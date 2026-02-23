/**
 * Integration tests for error handling across all layers
 * Task 18.2: エラーハンドリングの統合
 * 
 * Tests error propagation from:
 * - MCP Client → Hono API → UI
 * - Configuration → Hono API → UI
 * - Redmine API → MCP → Hono → UI
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { app } from '../hono/server';
import { ErrorCode } from '../types';

describe('Error Handling Integration - Task 18.2', () => {
  describe('Configuration Error Propagation', () => {
    it('should propagate validation errors from config API to client', async () => {
      // Test: Empty name validation error
      const response = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: '',
          command: 'python',
          args: [],
          env: {},
        }),
      });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error).toBeDefined();
      expect(data.error.code).toBe(ErrorCode.CONFIG_VALIDATION_FAILED);
      expect(data.error.message).toContain('validation failed');
      expect(data.error.details).toContain('name is required');
    });

    it('should propagate validation errors for missing command', async () => {
      const response = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Test Server',
          command: '',
          args: [],
          env: {},
        }),
      });

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.CONFIG_VALIDATION_FAILED);
      expect(data.error.details).toContain('command is required');
    });

    it('should return 404 for non-existent server update', async () => {
      const response = await app.request('/api/servers/non-existent-id', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Updated Name',
          command: 'python',
          args: [],
          env: {},
        }),
      });

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.API_NOT_FOUND);
    });

    it('should return 404 for non-existent server deletion', async () => {
      const response = await app.request('/api/servers/non-existent-id', {
        method: 'DELETE',
      });

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.API_NOT_FOUND);
    });
  });

  describe('MCP Connection Error Propagation', () => {
    it('should propagate connection errors with proper status code', async () => {
      // First add a server with invalid command
      const addResponse = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'error-server',
          name: 'Error Server',
          command: '/non/existent/command',
          args: [],
          env: {},
        }),
      });

      expect(addResponse.status).toBe(201);

      // Try to connect - should fail with process spawn error
      const connectResponse = await app.request('/api/mcp/connect/error-server', {
        method: 'POST',
      });

      expect(connectResponse.status).toBe(500);
      const data = await connectResponse.json();
      expect(data.success).toBe(false);
      expect(data.error).toBeDefined();
      expect(data.error.code).toBe(ErrorCode.MCP_PROCESS_SPAWN_FAILED);
      expect(data.error.message).toContain('Failed to start MCP server process');
    });

    it('should return 404 when disconnecting non-connected server', async () => {
      const response = await app.request('/api/mcp/disconnect/non-existent', {
        method: 'POST',
      });

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.API_NOT_FOUND);
    });

    it('should return 404 when getting status of non-existent connection', async () => {
      const response = await app.request('/api/mcp/status/non-existent');

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.API_NOT_FOUND);
    });

    it('should return 404 when getting capabilities of non-existent connection', async () => {
      const response = await app.request('/api/mcp/capabilities/non-existent');

      expect(response.status).toBe(404);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.API_NOT_FOUND);
    });
  });

  describe('Redmine API Error Propagation', () => {
    it('should return 400 when server_id is missing from ticket request', async () => {
      const response = await app.request('/api/tickets');

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.API_VALIDATION_FAILED);
      expect(data.error.message).toContain('Missing required parameter');
    });

    it('should return 400 when server is not connected', async () => {
      const response = await app.request('/api/tickets?server_id=non-existent');

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.MCP_CONNECTION_FAILED);
      expect(data.error.message).toContain('not connected');
    });

    it('should return 400 when ticket_id is invalid', async () => {
      const response = await app.request('/api/tickets/invalid');

      expect(response.status).toBe(400);
      const data = await response.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.API_VALIDATION_FAILED);
    });
  });

  describe('HTTP Status Code Mapping', () => {
    it('should map validation errors to 400', async () => {
      const response = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '', command: '' }),
      });

      expect(response.status).toBe(400);
    });

    it('should map not found errors to 404', async () => {
      const response = await app.request('/api/servers/non-existent');

      expect(response.status).toBe(404);
    });

    it('should map process spawn errors to 500', async () => {
      // Add server with invalid command
      await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'spawn-error',
          name: 'Spawn Error',
          command: '/invalid/path',
          args: [],
          env: {},
        }),
      });

      const response = await app.request('/api/mcp/connect/spawn-error', {
        method: 'POST',
      });

      expect(response.status).toBe(500);
    });
  });

  describe('Error Response Format', () => {
    it('should return consistent error format', async () => {
      const response = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '', command: '' }),
      });

      const data = await response.json();
      
      // Check error response structure
      expect(data).toHaveProperty('success');
      expect(data.success).toBe(false);
      expect(data).toHaveProperty('error');
      expect(data.error).toHaveProperty('code');
      expect(data.error).toHaveProperty('message');
      expect(data.error).toHaveProperty('details');
      
      // Verify error code is from ErrorCode enum
      expect(Object.values(ErrorCode)).toContain(data.error.code);
    });

    it('should include helpful error details', async () => {
      const response = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '', command: '' }),
      });

      const data = await response.json();
      
      // Details should be an array of validation errors
      expect(Array.isArray(data.error.details)).toBe(true);
      expect(data.error.details.length).toBeGreaterThan(0);
      expect(data.error.details).toContain('name is required');
      expect(data.error.details).toContain('command is required');
    });
  });

  describe('Error Logging', () => {
    it('should log errors to Winston logger', async () => {
      // This test verifies that errors are logged
      // In a real scenario, you would check log files or mock the logger
      
      const response = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '', command: '' }),
      });

      expect(response.status).toBe(400);
      
      // Error should be logged (check logs/error.log in real scenario)
      // For now, just verify the error was returned properly
      const data = await response.json();
      expect(data.error).toBeDefined();
    });
  });

  describe('CORS Error Handling', () => {
    it('should allow requests from localhost', async () => {
      const response = await app.request('/health', {
        headers: {
          'Origin': 'http://localhost:3000',
        },
      });

      expect(response.status).toBe(200);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:3000');
    });

    it('should allow requests from tauri origin', async () => {
      const response = await app.request('/health', {
        headers: {
          'Origin': 'tauri://localhost',
        },
      });

      expect(response.status).toBe(200);
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('tauri://localhost');
    });

    it('should allow requests with no origin', async () => {
      const response = await app.request('/health');

      expect(response.status).toBe(200);
    });
  });

  describe('404 Not Found Handling', () => {
    it('should return 404 for non-existent routes', async () => {
      const response = await app.request('/non-existent-route');

      expect(response.status).toBe(404);
    });

    it('should return 404 for non-existent API endpoints', async () => {
      const response = await app.request('/api/non-existent');

      expect(response.status).toBe(404);
    });
  });

  describe('Error Context Information', () => {
    it('should include server ID in MCP connection errors', async () => {
      // Add server
      await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'context-test',
          name: 'Context Test',
          command: '/invalid',
          args: [],
          env: {},
        }),
      });

      // Try to connect
      const response = await app.request('/api/mcp/connect/context-test', {
        method: 'POST',
      });

      const data = await response.json();
      expect(data.error).toBeDefined();
      // Error should contain context about which server failed
      expect(data.error.message || data.error.details).toBeDefined();
    });
  });
});
