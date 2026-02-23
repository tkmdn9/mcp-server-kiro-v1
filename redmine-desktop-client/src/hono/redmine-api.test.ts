import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { redmineApi, getCaches } from './redmine-api';
import { getConnectionManager } from './mcp-api';
import { MCPClient } from '../mcp/client';

// Mock the logger
vi.mock('./logger', () => ({
  createLogger: () => ({
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  }),
}));

// Mock the connection manager
vi.mock('./mcp-api', () => ({
  getConnectionManager: vi.fn(),
}));

describe('Redmine API', () => {
  let mockConnectionManager: any;
  let mockClient: any;

  beforeEach(() => {
    // Clear all caches before each test
    const caches = getCaches();
    caches.ticketListCache.clear();
    caches.ticketDetailCache.clear();
    caches.projectsCache.clear();
    caches.usersCache.clear();

    // Create mock client
    mockClient = {
      isRunning: vi.fn().mockReturnValue(true),
      callTool: vi.fn(),
    };

    // Create mock connection manager
    mockConnectionManager = {
      getClient: vi.fn().mockReturnValue(mockClient),
    };

    // Mock getConnectionManager to return our mock
    vi.mocked(getConnectionManager).mockReturnValue(mockConnectionManager);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /tickets', () => {
    it('should return tickets list successfully', async () => {
      const mockTickets = {
        issues: [
          {
            id: 1,
            subject: 'Test ticket',
            status: { id: 1, name: 'New' },
            priority: { id: 2, name: 'Normal' },
          },
        ],
        total_count: 1,
      };

      mockClient.callTool.mockResolvedValue({
        content: [{ type: 'text', text: JSON.stringify(mockTickets) }],
      });

      const req = new Request('http://localhost/tickets?server_id=test-server');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data).toEqual(mockTickets);
      expect(mockClient.callTool).toHaveBeenCalledWith('list_issues', {
        limit: 25,
        offset: 0,
      });
    });

    it('should handle query parameters correctly', async () => {
      const mockTickets = { issues: [], total_count: 0 };

      mockClient.callTool.mockResolvedValue({
        content: [{ type: 'text', text: JSON.stringify(mockTickets) }],
      });

      const req = new Request(
        'http://localhost/tickets?server_id=test-server&project_id=5&status_id=open&limit=10&offset=20'
      );
      const res = await redmineApi.fetch(req);

      expect(res.status).toBe(200);
      expect(mockClient.callTool).toHaveBeenCalledWith('list_issues', {
        limit: 10,
        offset: 20,
        project_id: 5,
        status_id: 'open',
      });
    });

    it('should return 400 when server_id is missing', async () => {
      const req = new Request('http://localhost/tickets');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('API_VALIDATION_FAILED');
    });

    it('should return 400 when server is not connected', async () => {
      mockClient.isRunning.mockReturnValue(false);

      const req = new Request('http://localhost/tickets?server_id=test-server');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('MCP_CONNECTION_FAILED');
    });

    it('should handle authentication errors', async () => {
      mockClient.callTool.mockResolvedValue({
        content: [{ type: 'text', text: 'Error: Authentication failed' }],
      });

      const req = new Request('http://localhost/tickets?server_id=test-server');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(401);
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('REDMINE_AUTH_FAILED');
    });

    it('should handle permission errors', async () => {
      mockClient.callTool.mockResolvedValue({
        content: [{ type: 'text', text: 'Error: Permission denied' }],
      });

      const req = new Request('http://localhost/tickets?server_id=test-server');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(403);
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('REDMINE_PERMISSION_DENIED');
    });

    it('should handle not found errors', async () => {
      mockClient.callTool.mockResolvedValue({
        content: [{ type: 'text', text: 'Error: Resource not found' }],
      });

      const req = new Request('http://localhost/tickets?server_id=test-server');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(404);
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('REDMINE_NOT_FOUND');
    });

    it('should handle connection errors', async () => {
      mockClient.callTool.mockResolvedValue({
        content: [{ type: 'text', text: 'Error: Connection failed' }],
      });

      const req = new Request('http://localhost/tickets?server_id=test-server');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(502);
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('REDMINE_CONNECTION_FAILED');
    });

    it('should handle MCP timeout errors', async () => {
      mockClient.callTool.mockRejectedValue(new Error('Request timeout'));

      const req = new Request('http://localhost/tickets?server_id=test-server');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(504);
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('MCP_TIMEOUT');
    });
  });

  describe('GET /tickets/:id', () => {
    it('should return ticket details successfully', async () => {
      const mockTicket = {
        issue: {
          id: 1,
          subject: 'Test ticket',
          description: 'Test description',
          status: { id: 1, name: 'New' },
        },
      };

      mockClient.callTool.mockResolvedValue({
        content: [{ type: 'text', text: JSON.stringify(mockTicket) }],
      });

      const req = new Request('http://localhost/tickets/1?server_id=test-server');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data).toEqual(mockTicket);
      expect(mockClient.callTool).toHaveBeenCalledWith('get_issue', {
        issue_id: 1,
      });
    });

    it('should return 400 when server_id is missing', async () => {
      const req = new Request('http://localhost/tickets/1');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('API_VALIDATION_FAILED');
    });

    it('should return 400 when ticket ID is invalid', async () => {
      const req = new Request('http://localhost/tickets/invalid?server_id=test-server');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('API_VALIDATION_FAILED');
    });
  });

  describe('GET /projects', () => {
    it('should return projects list successfully', async () => {
      const mockProjects = {
        projects: [
          {
            id: 1,
            name: 'Test Project',
            identifier: 'test-project',
          },
        ],
        total_count: 1,
      };

      mockClient.callTool.mockResolvedValue({
        content: [{ type: 'text', text: JSON.stringify(mockProjects) }],
      });

      const req = new Request('http://localhost/projects?server_id=test-server');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data).toEqual(mockProjects);
      expect(mockClient.callTool).toHaveBeenCalledWith('list_projects', {});
    });

    it('should return 400 when server_id is missing', async () => {
      const req = new Request('http://localhost/projects');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('API_VALIDATION_FAILED');
    });
  });

  describe('GET /users', () => {
    it('should return users list successfully', async () => {
      const mockUsers = {
        users: [
          {
            id: 1,
            login: 'testuser',
            firstname: 'Test',
            lastname: 'User',
          },
        ],
        total_count: 1,
      };

      mockClient.callTool.mockResolvedValue({
        content: [{ type: 'text', text: JSON.stringify(mockUsers) }],
      });

      const req = new Request('http://localhost/users?server_id=test-server');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data).toEqual(mockUsers);
      expect(mockClient.callTool).toHaveBeenCalledWith('list_users', {});
    });

    it('should return 400 when server_id is missing', async () => {
      const req = new Request('http://localhost/users');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('API_VALIDATION_FAILED');
    });
  });

  describe('GET /users/:id', () => {
    it('should return user details successfully', async () => {
      const mockUser = {
        user: {
          id: 1,
          login: 'testuser',
          firstname: 'Test',
          lastname: 'User',
          mail: 'test@example.com',
        },
      };

      mockClient.callTool.mockResolvedValue({
        content: [{ type: 'text', text: JSON.stringify(mockUser) }],
      });

      const req = new Request('http://localhost/users/1?server_id=test-server');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data).toEqual(mockUser);
      expect(mockClient.callTool).toHaveBeenCalledWith('get_user', {
        user_id: 1,
      });
    });

    it('should return 400 when server_id is missing', async () => {
      const req = new Request('http://localhost/users/1');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('API_VALIDATION_FAILED');
    });

    it('should return 400 when user ID is invalid', async () => {
      const req = new Request('http://localhost/users/invalid?server_id=test-server');
      const res = await redmineApi.fetch(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error.code).toBe('API_VALIDATION_FAILED');
    });
  });
});
