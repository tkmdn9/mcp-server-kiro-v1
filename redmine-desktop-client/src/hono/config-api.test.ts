import { describe, it, expect, beforeEach } from 'vitest';
import { app } from './server';
import { initializeServerConfigs } from './config-api';
import { ErrorCode } from '../types';

describe('Server Configuration API - Task 6.1', () => {
  // Reset server configurations before each test
  beforeEach(() => {
    initializeServerConfigs([]);
  });

  describe('GET /api/servers', () => {
    it('should return empty array when no servers configured', async () => {
      const res = await app.request('/api/servers');
      
      expect(res.status).toBe(200);
      
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.data).toEqual([]);
    });

    it('should return all configured servers', async () => {
      // Add some servers first
      const server1 = {
        name: 'Server 1',
        command: 'python',
        args: ['-m', 'server'],
        env: { KEY: 'value' },
      };
      
      const server2 = {
        name: 'Server 2',
        command: 'node',
        args: ['index.js'],
        env: {},
      };
      
      await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(server1),
      });
      
      await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(server2),
      });
      
      // Get all servers
      const res = await app.request('/api/servers');
      
      expect(res.status).toBe(200);
      
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.data).toHaveLength(2);
      expect(data.data[0].name).toBe('Server 1');
      expect(data.data[1].name).toBe('Server 2');
    });
  });

  describe('POST /api/servers', () => {
    it('should add a new server configuration', async () => {
      const newServer = {
        name: 'Test Server',
        command: 'python',
        args: ['-m', 'server'],
        env: {
          REDMINE_URL: 'https://redmine.example.com',
          REDMINE_API_KEY: 'test-key',
        },
      };
      
      const res = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newServer),
      });
      
      expect(res.status).toBe(201);
      
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.data).toMatchObject({
        name: 'Test Server',
        command: 'python',
        args: ['-m', 'server'],
        env: {
          REDMINE_URL: 'https://redmine.example.com',
          REDMINE_API_KEY: 'test-key',
        },
      });
      expect(data.data.id).toBeDefined();
      expect(data.data.createdAt).toBeDefined();
      expect(data.data.updatedAt).toBeDefined();
    });

    it('should generate ID if not provided', async () => {
      const newServer = {
        name: 'Test Server',
        command: 'python',
      };
      
      const res = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newServer),
      });
      
      expect(res.status).toBe(201);
      
      const data = await res.json();
      expect(data.data.id).toBeDefined();
      expect(typeof data.data.id).toBe('string');
      expect(data.data.id.length).toBeGreaterThan(0);
    });

    it('should use provided ID if valid', async () => {
      const newServer = {
        id: 'custom-id-123',
        name: 'Test Server',
        command: 'python',
      };
      
      const res = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newServer),
      });
      
      expect(res.status).toBe(201);
      
      const data = await res.json();
      expect(data.data.id).toBe('custom-id-123');
    });

    it('should set default empty arrays and objects for optional fields', async () => {
      const newServer = {
        name: 'Minimal Server',
        command: 'python',
      };
      
      const res = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newServer),
      });
      
      expect(res.status).toBe(201);
      
      const data = await res.json();
      expect(data.data.args).toEqual([]);
      expect(data.data.env).toEqual({});
    });

    it('should reject configuration with missing name', async () => {
      const invalidServer = {
        command: 'python',
      };
      
      const res = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidServer),
      });
      
      expect(res.status).toBe(400);
      
      const data = await res.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.CONFIG_VALIDATION_FAILED);
      expect(data.error.details).toContain('name is required');
    });

    it('should reject configuration with empty name', async () => {
      const invalidServer = {
        name: '',
        command: 'python',
      };
      
      const res = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidServer),
      });
      
      expect(res.status).toBe(400);
      
      const data = await res.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.CONFIG_VALIDATION_FAILED);
      expect(data.error.details).toContain('name is required');
    });

    it('should reject configuration with missing command', async () => {
      const invalidServer = {
        name: 'Test Server',
      };
      
      const res = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidServer),
      });
      
      expect(res.status).toBe(400);
      
      const data = await res.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.CONFIG_VALIDATION_FAILED);
      expect(data.error.details).toContain('command is required');
    });

    it('should reject configuration with empty command', async () => {
      const invalidServer = {
        name: 'Test Server',
        command: '',
      };
      
      const res = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(invalidServer),
      });
      
      expect(res.status).toBe(400);
      
      const data = await res.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.CONFIG_VALIDATION_FAILED);
      expect(data.error.details).toContain('command is required');
    });

    it('should reject configuration with duplicate ID', async () => {
      const server1 = {
        id: 'duplicate-id',
        name: 'Server 1',
        command: 'python',
      };
      
      const server2 = {
        id: 'duplicate-id',
        name: 'Server 2',
        command: 'node',
      };
      
      // Add first server
      await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(server1),
      });
      
      // Try to add second server with same ID
      const res = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(server2),
      });
      
      expect(res.status).toBe(400);
      
      const data = await res.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.CONFIG_VALIDATION_FAILED);
      expect(data.error.message).toContain('already exists');
    });

    it('should reject invalid JSON', async () => {
      const res = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: 'invalid json',
      });
      
      expect(res.status).toBe(500);
      
      const data = await res.json();
      expect(data.success).toBe(false);
    });
  });

  describe('PUT /api/servers/:id', () => {
    it('should update an existing server configuration', async () => {
      // Add a server first
      const createRes = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Original Name',
          command: 'python',
        }),
      });
      
      const created = await createRes.json();
      const serverId = created.data.id;
      
      // Small delay to ensure different timestamp
      await new Promise(resolve => setTimeout(resolve, 10));
      
      // Update the server
      const updatedServer = {
        name: 'Updated Name',
        command: 'node',
        args: ['index.js'],
        env: { NEW_KEY: 'new value' },
      };
      
      const res = await app.request(`/api/servers/${serverId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedServer),
      });
      
      expect(res.status).toBe(200);
      
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.data.id).toBe(serverId);
      expect(data.data.name).toBe('Updated Name');
      expect(data.data.command).toBe('node');
      expect(data.data.args).toEqual(['index.js']);
      expect(data.data.env).toEqual({ NEW_KEY: 'new value' });
      expect(data.data.createdAt).toBe(created.data.createdAt);
      expect(data.data.updatedAt).not.toBe(created.data.updatedAt);
    });

    it('should preserve original ID when updating', async () => {
      // Add a server first
      const createRes = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'original-id',
          name: 'Original Name',
          command: 'python',
        }),
      });
      
      const created = await createRes.json();
      
      // Try to update with different ID in body (should be ignored)
      const updatedServer = {
        id: 'different-id',
        name: 'Updated Name',
        command: 'node',
      };
      
      const res = await app.request('/api/servers/original-id', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedServer),
      });
      
      expect(res.status).toBe(200);
      
      const data = await res.json();
      expect(data.data.id).toBe('original-id');
    });

    it('should preserve createdAt when updating', async () => {
      // Add a server first
      const createRes = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Original Name',
          command: 'python',
        }),
      });
      
      const created = await createRes.json();
      const originalCreatedAt = created.data.createdAt;
      
      // Update the server
      const res = await app.request(`/api/servers/${created.data.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Updated Name',
          command: 'node',
        }),
      });
      
      const data = await res.json();
      expect(data.data.createdAt).toBe(originalCreatedAt);
    });

    it('should return 404 for non-existent server', async () => {
      const res = await app.request('/api/servers/non-existent-id', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Updated Name',
          command: 'node',
        }),
      });
      
      expect(res.status).toBe(404);
      
      const data = await res.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.API_NOT_FOUND);
    });

    it('should reject invalid configuration', async () => {
      // Add a server first
      const createRes = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Original Name',
          command: 'python',
        }),
      });
      
      const created = await createRes.json();
      
      // Try to update with invalid data
      const res = await app.request(`/api/servers/${created.data.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: '',
          command: 'node',
        }),
      });
      
      expect(res.status).toBe(400);
      
      const data = await res.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.CONFIG_VALIDATION_FAILED);
    });
  });

  describe('DELETE /api/servers/:id', () => {
    it('should delete an existing server configuration', async () => {
      // Add a server first
      const createRes = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Test Server',
          command: 'python',
        }),
      });
      
      const created = await createRes.json();
      const serverId = created.data.id;
      
      // Delete the server
      const res = await app.request(`/api/servers/${serverId}`, {
        method: 'DELETE',
      });
      
      expect(res.status).toBe(200);
      
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.data.id).toBe(serverId);
      expect(data.data.name).toBe('Test Server');
      
      // Verify server is deleted
      const getRes = await app.request('/api/servers');
      const getResData = await getRes.json();
      expect(getResData.data).toHaveLength(0);
    });

    it('should return 404 for non-existent server', async () => {
      const res = await app.request('/api/servers/non-existent-id', {
        method: 'DELETE',
      });
      
      expect(res.status).toBe(404);
      
      const data = await res.json();
      expect(data.success).toBe(false);
      expect(data.error.code).toBe(ErrorCode.API_NOT_FOUND);
    });

    it('should not affect other servers when deleting one', async () => {
      // Add two servers
      const server1Res = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Server 1',
          command: 'python',
        }),
      });
      
      const server2Res = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Server 2',
          command: 'node',
        }),
      });
      
      const server1 = await server1Res.json();
      const server2 = await server2Res.json();
      
      // Delete server 1
      await app.request(`/api/servers/${server1.data.id}`, {
        method: 'DELETE',
      });
      
      // Verify server 2 still exists
      const getRes = await app.request('/api/servers');
      const getResData = await getRes.json();
      expect(getResData.data).toHaveLength(1);
      expect(getResData.data[0].id).toBe(server2.data.id);
      expect(getResData.data[0].name).toBe('Server 2');
    });
  });

  describe('CRUD Integration', () => {
    it('should support complete CRUD cycle', async () => {
      // CREATE
      const createRes = await app.request('/api/servers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Test Server',
          command: 'python',
          args: ['-m', 'server'],
        }),
      });
      
      expect(createRes.status).toBe(201);
      const created = await createRes.json();
      const serverId = created.data.id;
      
      // READ (list)
      const listRes = await app.request('/api/servers');
      const listData = await listRes.json();
      expect(listData.data).toHaveLength(1);
      expect(listData.data[0].id).toBe(serverId);
      
      // UPDATE
      const updateRes = await app.request(`/api/servers/${serverId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Updated Server',
          command: 'node',
          args: ['index.js'],
        }),
      });
      
      expect(updateRes.status).toBe(200);
      const updated = await updateRes.json();
      expect(updated.data.name).toBe('Updated Server');
      expect(updated.data.command).toBe('node');
      
      // DELETE
      const deleteRes = await app.request(`/api/servers/${serverId}`, {
        method: 'DELETE',
      });
      
      expect(deleteRes.status).toBe(200);
      
      // Verify deletion
      const finalListRes = await app.request('/api/servers');
      const finalListData = await finalListRes.json();
      expect(finalListData.data).toHaveLength(0);
    });
  });
});
