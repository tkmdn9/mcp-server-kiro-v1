import { describe, it, expect } from 'vitest';
import { validateServerConfig, validateServerConfigs } from './validation';

describe('Server Configuration Validation - Task 6.3', () => {
  describe('validateServerConfig', () => {
    describe('Valid configurations', () => {
      it('should accept valid minimal configuration', () => {
        const config = {
          name: 'Test Server',
          command: 'python',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(true);
        expect(result.errors).toHaveLength(0);
      });

      it('should accept valid complete configuration', () => {
        const config = {
          id: 'test-id-123',
          name: 'Test Server',
          command: 'python',
          args: ['-m', 'server'],
          env: {
            REDMINE_URL: 'https://redmine.example.com',
            REDMINE_API_KEY: 'test-key',
          },
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(true);
        expect(result.errors).toHaveLength(0);
      });

      it('should accept configuration with empty args array', () => {
        const config = {
          name: 'Test Server',
          command: 'python',
          args: [],
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(true);
        expect(result.errors).toHaveLength(0);
      });

      it('should accept configuration with empty env object', () => {
        const config = {
          name: 'Test Server',
          command: 'python',
          env: {},
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(true);
        expect(result.errors).toHaveLength(0);
      });
    });

    describe('Invalid configurations - required fields', () => {
      it('should reject null configuration', () => {
        const result = validateServerConfig(null);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('Configuration must be an object');
      });

      it('should reject undefined configuration', () => {
        const result = validateServerConfig(undefined);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('Configuration must be an object');
      });

      it('should reject non-object configuration', () => {
        const result = validateServerConfig('not an object');
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('Configuration must be an object');
      });

      it('should reject configuration with missing name', () => {
        const config = {
          command: 'python',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('name is required');
      });

      it('should reject configuration with empty name', () => {
        const config = {
          name: '',
          command: 'python',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('name is required');
      });

      it('should reject configuration with whitespace-only name', () => {
        const config = {
          name: '   ',
          command: 'python',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('name is required');
      });

      it('should reject configuration with missing command', () => {
        const config = {
          name: 'Test Server',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('command is required');
      });

      it('should reject configuration with empty command', () => {
        const config = {
          name: 'Test Server',
          command: '',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('command is required');
      });

      it('should reject configuration with whitespace-only command', () => {
        const config = {
          name: 'Test Server',
          command: '   ',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('command is required');
      });
    });

    describe('Invalid configurations - field types', () => {
      it('should reject configuration with non-string name', () => {
        const config = {
          name: 123,
          command: 'python',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('name must be a string');
      });

      it('should reject configuration with non-string command', () => {
        const config = {
          name: 'Test Server',
          command: 123,
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('command must be a string');
      });

      it('should reject configuration with non-array args', () => {
        const config = {
          name: 'Test Server',
          command: 'python',
          args: 'not an array',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('args must be an array');
      });

      it('should reject configuration with non-string args elements', () => {
        const config = {
          name: 'Test Server',
          command: 'python',
          args: ['-m', 123, 'server'],
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('args[1] must be a string');
      });

      it('should reject configuration with non-object env', () => {
        const config = {
          name: 'Test Server',
          command: 'python',
          env: 'not an object',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('env must be an object');
      });

      it('should reject configuration with array env', () => {
        const config = {
          name: 'Test Server',
          command: 'python',
          env: ['not', 'an', 'object'],
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('env must be an object');
      });

      it('should reject configuration with non-string env values', () => {
        const config = {
          name: 'Test Server',
          command: 'python',
          env: {
            VALID_KEY: 'valid value',
            INVALID_KEY: 123,
          },
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('env.INVALID_KEY must be a string');
      });

      it('should reject configuration with non-string id', () => {
        const config = {
          id: 123,
          name: 'Test Server',
          command: 'python',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('id must be a string');
      });

      it('should reject configuration with empty id', () => {
        const config = {
          id: '',
          name: 'Test Server',
          command: 'python',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('id cannot be empty');
      });
    });

    describe('Invalid configurations - field formats', () => {
      it('should reject configuration with name longer than 100 characters', () => {
        const config = {
          name: 'A'.repeat(101),
          command: 'python',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('name must be 100 characters or less');
      });

      it('should accept configuration with name exactly 100 characters', () => {
        const config = {
          name: 'A'.repeat(100),
          command: 'python',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(true);
        expect(result.errors).toHaveLength(0);
      });

      it('should reject configuration with invalid createdAt date', () => {
        const config = {
          name: 'Test Server',
          command: 'python',
          createdAt: 'not a date',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('createdAt must be a valid ISO date string');
      });

      it('should reject configuration with non-string createdAt', () => {
        const config = {
          name: 'Test Server',
          command: 'python',
          createdAt: 123,
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('createdAt must be a string');
      });

      it('should reject configuration with invalid updatedAt date', () => {
        const config = {
          name: 'Test Server',
          command: 'python',
          updatedAt: 'not a date',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('updatedAt must be a valid ISO date string');
      });

      it('should reject configuration with non-string updatedAt', () => {
        const config = {
          name: 'Test Server',
          command: 'python',
          updatedAt: 123,
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors).toContain('updatedAt must be a string');
      });
    });

    describe('Multiple validation errors', () => {
      it('should return all validation errors', () => {
        const config = {
          name: '',
          command: '',
          args: 'not an array',
          env: 'not an object',
        };
        
        const result = validateServerConfig(config);
        
        expect(result.valid).toBe(false);
        expect(result.errors.length).toBeGreaterThan(1);
        expect(result.errors).toContain('name is required');
        expect(result.errors).toContain('command is required');
        expect(result.errors).toContain('args must be an array');
        expect(result.errors).toContain('env must be an object');
      });
    });
  });

  describe('validateServerConfigs', () => {
    it('should accept empty array', () => {
      const result = validateServerConfigs([]);
      
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should accept array with valid configurations', () => {
      const configs = [
        {
          id: 'id-1',
          name: 'Server 1',
          command: 'python',
        },
        {
          id: 'id-2',
          name: 'Server 2',
          command: 'node',
        },
      ];
      
      const result = validateServerConfigs(configs);
      
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject non-array input', () => {
      const result = validateServerConfigs('not an array');
      
      expect(result.valid).toBe(false);
      expect(result.errors).toContain('Configurations must be an array');
    });

    it('should reject array with invalid configurations', () => {
      const configs = [
        {
          name: 'Valid Server',
          command: 'python',
        },
        {
          name: '',
          command: 'node',
        },
      ];
      
      const result = validateServerConfigs(configs);
      
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Config[1]'))).toBe(true);
    });

    it('should reject configurations with duplicate IDs', () => {
      const configs = [
        {
          id: 'duplicate-id',
          name: 'Server 1',
          command: 'python',
        },
        {
          id: 'duplicate-id',
          name: 'Server 2',
          command: 'node',
        },
      ];
      
      const result = validateServerConfigs(configs);
      
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Duplicate IDs'))).toBe(true);
    });

    it('should reject configurations with duplicate names', () => {
      const configs = [
        {
          id: 'id-1',
          name: 'Duplicate Name',
          command: 'python',
        },
        {
          id: 'id-2',
          name: 'Duplicate Name',
          command: 'node',
        },
      ];
      
      const result = validateServerConfigs(configs);
      
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('Duplicate names'))).toBe(true);
    });

    it('should return all validation errors for multiple configs', () => {
      const configs = [
        {
          name: '',
          command: 'python',
        },
        {
          name: 'Valid',
          command: '',
        },
      ];
      
      const result = validateServerConfigs(configs);
      
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(2);
    });
  });
});
