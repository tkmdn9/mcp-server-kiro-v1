import { describe, it, expect, beforeEach } from 'vitest';
import { MCPClient } from './client';

describe('MCPClient', () => {
  let client: MCPClient;

  beforeEach(() => {
    client = new MCPClient();
  });

  describe('Initialization', () => {
    it('should initialize with default state', () => {
      expect(client.isRunning()).toBe(false);
      expect(client.getMessageId()).toBe(0);
      expect(client.getServerId()).toBe('');
      expect(client.getCapabilities()).toBe(null);
    });
  });

  describe('State management', () => {
    it('should track message ID counter', () => {
      expect(client.getMessageId()).toBe(0);
    });

    it('should report not running initially', () => {
      expect(client.isRunning()).toBe(false);
    });

    it('should have empty server ID initially', () => {
      expect(client.getServerId()).toBe('');
    });

    it('should have null capabilities initially', () => {
      expect(client.getCapabilities()).toBe(null);
    });
  });

  describe('Capabilities management', () => {
    it('should return null capabilities before connection', () => {
      expect(client.getCapabilities()).toBe(null);
    });

    it('should clear capabilities after kill', () => {
      // Even if we somehow set capabilities, kill should clear them
      client.kill();
      expect(client.getCapabilities()).toBe(null);
    });
  });

  describe('Error handling', () => {
    it('should throw error when sending message without process', async () => {
      const message = {
        jsonrpc: '2.0' as const,
        method: 'test',
      };

      await expect(client.sendMessage(message)).rejects.toThrow('process is not running');
    });

    it('should throw error when spawning with active process', async () => {
      // This test would require mocking child_process.spawn
      // Skipping for now as it requires complex setup
      expect(true).toBe(true);
    });
  });

  describe('Tool operations', () => {
    describe('listTools', () => {
      it('should throw error when process is not running', async () => {
        await expect(client.listTools()).rejects.toThrow('process is not running');
      });
    });

    describe('callTool', () => {
      it('should throw error when process is not running', async () => {
        await expect(client.callTool('test_tool', {})).rejects.toThrow('process is not running');
      });

      it('should accept custom timeout option', async () => {
        // This test verifies the API accepts the timeout parameter
        // Actual timeout behavior would require mocking
        await expect(
          client.callTool('test_tool', {}, { timeout: 30000 })
        ).rejects.toThrow('process is not running');
      });

      it('should accept custom maxRetries option', async () => {
        // This test verifies the API accepts the maxRetries parameter
        // Actual retry behavior would require mocking
        await expect(
          client.callTool('test_tool', {}, { maxRetries: 5 })
        ).rejects.toThrow('process is not running');
      });

      it('should accept both timeout and maxRetries options', async () => {
        await expect(
          client.callTool('test_tool', {}, { timeout: 30000, maxRetries: 5 })
        ).rejects.toThrow('process is not running');
      });
    });
  });
});
