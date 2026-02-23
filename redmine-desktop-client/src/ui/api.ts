// API communication layer for Hono server
import type { ServerConfig, Ticket, TicketDetail } from './store';

const API_BASE_URL = 'http://localhost:3000/api';

export interface APIResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

export class APIError extends Error {
  constructor(
    public code: string,
    message: string,
    public details?: any
  ) {
    super(message);
    this.name = 'APIError';
  }
}

// Generic fetch wrapper with error handling
async function apiFetch<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    });

    const data: APIResponse<T> = await response.json();

    if (!data.success || data.error) {
      throw new APIError(
        data.error?.code || 'UNKNOWN_ERROR',
        data.error?.message || 'An unknown error occurred',
        data.error?.details
      );
    }

    return data.data as T;
  } catch (error) {
    if (error instanceof APIError) {
      throw error;
    }

    // Network or parsing error
    if (error instanceof Error) {
      throw new APIError('NETWORK_ERROR', error.message);
    }

    throw new APIError('UNKNOWN_ERROR', 'An unknown error occurred');
  }
}

// Server Configuration API
export const serverAPI = {
  async list(): Promise<ServerConfig[]> {
    return apiFetch<ServerConfig[]>('/servers');
  },

  async create(config: Omit<ServerConfig, 'id'>): Promise<ServerConfig> {
    return apiFetch<ServerConfig>('/servers', {
      method: 'POST',
      body: JSON.stringify(config),
    });
  },

  async update(id: string, config: Partial<ServerConfig>): Promise<ServerConfig> {
    return apiFetch<ServerConfig>(`/servers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(config),
    });
  },

  async delete(id: string): Promise<void> {
    return apiFetch<void>(`/servers/${id}`, {
      method: 'DELETE',
    });
  },
};

// MCP Connection API
export const mcpAPI = {
  async connect(serverId: string): Promise<{ capabilities: any }> {
    return apiFetch<{ capabilities: any }>(`/mcp/connect/${serverId}`, {
      method: 'POST',
    });
  },

  async disconnect(serverId: string): Promise<void> {
    return apiFetch<void>(`/mcp/disconnect/${serverId}`, {
      method: 'POST',
    });
  },

  async getStatus(serverId: string): Promise<{ status: string }> {
    return apiFetch<{ status: string }>(`/mcp/status/${serverId}`);
  },

  async getCapabilities(serverId: string): Promise<{ capabilities: any }> {
    return apiFetch<{ capabilities: any }>(`/mcp/capabilities/${serverId}`);
  },
};

// Ticket API
export interface TicketFilters {
  server_id?: string;
  project_id?: number;
  status_id?: string;
  limit?: number;
  offset?: number;
}

export const ticketAPI = {
  async list(filters?: TicketFilters): Promise<Ticket[]> {
    const params = new URLSearchParams();
    if (filters) {
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined) {
          params.append(key, String(value));
        }
      });
    }

    const query = params.toString();
    return apiFetch<Ticket[]>(`/tickets${query ? `?${query}` : ''}`);
  },

  async get(id: number): Promise<TicketDetail> {
    return apiFetch<TicketDetail>(`/tickets/${id}`);
  },
};

// Project API
export interface Project {
  id: number;
  name: string;
  identifier: string;
  description: string;
}

export const projectAPI = {
  async list(): Promise<Project[]> {
    return apiFetch<Project[]>('/projects');
  },
};

// User API
export interface User {
  id: number;
  login: string;
  firstname: string;
  lastname: string;
  mail: string;
}

export const userAPI = {
  async list(): Promise<User[]> {
    return apiFetch<User[]>('/users');
  },

  async get(id: number): Promise<User> {
    return apiFetch<User>(`/users/${id}`);
  },
};
