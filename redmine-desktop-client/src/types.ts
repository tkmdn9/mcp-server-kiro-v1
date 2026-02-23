// Type definitions for Redmine Desktop Client

// ============================================================================
// Configuration Data Models
// ============================================================================

export interface ServerConfig {
  id: string;
  name: string;
  command: string;
  args: string[];
  env: Record<string, string>;
  createdAt?: string;
  updatedAt?: string;
}

export interface AppConfig {
  version: string;
  servers: ServerConfig[];
  preferences: UserPreferences;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  language: string;
  honoPort: number;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

// ============================================================================
// MCP Protocol Models
// ============================================================================

export interface MCPMessage {
  jsonrpc: '2.0';
  id?: number;
  method: string;
  params?: any;
}

export interface MCPResponse {
  jsonrpc: '2.0';
  id: number;
  result?: any;
  error?: {
    code: number;
    message: string;
    data?: any;
  };
}

export interface MCPCapabilities {
  tools: MCPTool[];
  resources: MCPResource[];
  prompts: MCPPrompt[];
}

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: {
    type: string;
    properties?: Record<string, any>;
    required?: string[];
  };
}

export interface MCPResource {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

export interface MCPPrompt {
  name: string;
  description?: string;
  arguments?: Array<{
    name: string;
    description?: string;
    required?: boolean;
  }>;
}

// ============================================================================
// Runtime Data Models
// ============================================================================

export type ConnectionStatus = 
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error'
  | 'reconnecting';

export interface MCPConnectionState {
  serverId: string;
  status: ConnectionStatus;
  capabilities: MCPCapabilities | null;
  error: string | null;
  connectedAt: Date | null;
  lastActivity: Date | null;
}

// ============================================================================
// Redmine Data Models
// ============================================================================

export interface RedmineIssue {
  id: number;
  project: { id: number; name: string };
  tracker: { id: number; name: string };
  status: { id: number; name: string };
  priority: { id: number; name: string };
  author: { id: number; name: string };
  assigned_to?: { id: number; name: string };
  subject: string;
  description: string;
  start_date: string | null;
  due_date: string | null;
  done_ratio: number;
  estimated_hours: number | null;
  created_on: string;
  updated_on: string;
  closed_on: string | null;
  custom_fields: CustomField[];
  attachments: Attachment[];
  journals: Journal[];
}

export interface CustomField {
  id: number;
  name: string;
  value: string | number | boolean | null;
}

export interface Attachment {
  id: number;
  filename: string;
  filesize: number;
  content_type: string;
  description: string;
  content_url: string;
  author: { id: number; name: string };
  created_on: string;
}

export interface Journal {
  id: number;
  user: { id: number; name: string };
  notes: string;
  created_on: string;
  details: JournalDetail[];
}

export interface JournalDetail {
  property: string;
  name: string;
  old_value: string;
  new_value: string;
}

export interface RedmineProject {
  id: number;
  name: string;
  identifier: string;
  description: string;
  status: number;
  is_public: boolean;
  created_on: string;
  updated_on: string;
}

export interface RedmineUser {
  id: number;
  login: string;
  firstname: string;
  lastname: string;
  mail: string;
  created_on: string;
  last_login_on: string | null;
}

// ============================================================================
// API Response Models
// ============================================================================

export interface APIResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

// ============================================================================
// Error Models
// ============================================================================

export enum ErrorCode {
  // Configuration Errors
  CONFIG_LOAD_FAILED = 'CONFIG_LOAD_FAILED',
  CONFIG_SAVE_FAILED = 'CONFIG_SAVE_FAILED',
  CONFIG_VALIDATION_FAILED = 'CONFIG_VALIDATION_FAILED',
  CONFIG_ENCRYPTION_FAILED = 'CONFIG_ENCRYPTION_FAILED',
  
  // MCP Connection Errors
  MCP_CONNECTION_FAILED = 'MCP_CONNECTION_FAILED',
  MCP_PROCESS_SPAWN_FAILED = 'MCP_PROCESS_SPAWN_FAILED',
  MCP_PROTOCOL_ERROR = 'MCP_PROTOCOL_ERROR',
  MCP_TIMEOUT = 'MCP_TIMEOUT',
  MCP_SERVER_ERROR = 'MCP_SERVER_ERROR',
  
  // API Errors
  API_REQUEST_FAILED = 'API_REQUEST_FAILED',
  API_VALIDATION_FAILED = 'API_VALIDATION_FAILED',
  API_UNAUTHORIZED = 'API_UNAUTHORIZED',
  API_NOT_FOUND = 'API_NOT_FOUND',
  
  // Redmine Errors
  REDMINE_AUTH_FAILED = 'REDMINE_AUTH_FAILED',
  REDMINE_PERMISSION_DENIED = 'REDMINE_PERMISSION_DENIED',
  REDMINE_NOT_FOUND = 'REDMINE_NOT_FOUND',
  REDMINE_CONNECTION_FAILED = 'REDMINE_CONNECTION_FAILED',
  
  // System Errors
  HONO_SERVER_START_FAILED = 'HONO_SERVER_START_FAILED',
  FILE_SYSTEM_ERROR = 'FILE_SYSTEM_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

export interface ApplicationError {
  code: ErrorCode;
  message: string;
  details?: any;
  timestamp: string;
  context?: {
    component: string;
    operation: string;
    serverId?: string;
  };
}

// ============================================================================
// UI Component Props
// ============================================================================

export interface Ticket {
  id: number;
  subject: string;
  status: string;
  priority: string;
  assignee: string;
  updated_on: string;
}

export interface TicketDetail extends Ticket {
  description: string;
  author: string;
  created_on: string;
  custom_fields: CustomField[];
  journals: Journal[];
  attachments: Attachment[];
}

export interface TicketFilters {
  status?: string;
  priority?: string;
  project_id?: number;
}
