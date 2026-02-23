# Design Document: Redmine Desktop Client

## Overview

Redmine Desktop Clientは、Tauri、Hono、およびMCP（Model Context Protocol）を組み合わせたクロスプラットフォームデスクトップアプリケーションです。本アプリケーションは、既存のRedmine MCPサーバー（Python/FastMCP実装）と通信し、Redmineチケットの閲覧と管理機能を提供します。

### アーキテクチャの特徴

- **Tauriデスクトップアプリケーション**: Rustバックエンド + Web技術フロントエンドによるネイティブアプリケーション
- **HonoローカルAPIサーバー**: TypeScript/Node.jsで実装されたRESTful APIサーバー
- **MCPプロトコル統合**: stdio通信を使用したMCPサーバーとの双方向通信
- **動的サーバー管理**: 複数のMCPサーバー設定を動的に追加・管理
- **セキュアな設定管理**: 暗号化された設定データの永続化

### 主要コンポーネント

1. **Tauriバックエンド（Rust）**: ネイティブ機能、ファイルシステムアクセス、プロセス管理
2. **Honoサーバー（TypeScript）**: RESTful API、MCPクライアント実装、ビジネスロジック
3. **フロントエンドUI（React/Vue/Svelte）**: ユーザーインターフェース、状態管理
4. **MCPクライアント**: stdio経由でMCPサーバーと通信するプロトコル実装

## Architecture

### システムアーキテクチャ図

```mermaid
graph TB
    subgraph "Desktop Application (Tauri)"
        UI[Frontend UI<br/>React/Vue/Svelte]
        TB[Tauri Backend<br/>Rust]
        HS[Hono Server<br/>TypeScript/Node.js]
        MC[MCP Client<br/>TypeScript]
    end
    
    subgraph "External Processes"
        MCP1[MCP Server 1<br/>Python/FastMCP]
        MCP2[MCP Server 2<br/>Python/FastMCP]
        MCP3[MCP Server N<br/>Python/FastMCP]
    end
    
    subgraph "Storage"
        CF[Config File<br/>Encrypted JSON]
        LF[Log Files]
    end
    
    UI -->|HTTP/REST| HS
    HS -->|MCP Protocol| MC
    MC -->|stdio| MCP1
    MC -->|stdio| MCP2
    MC -->|stdio| MCP3
    TB -->|File I/O| CF
    TB -->|File I/O| LF
    UI -->|Tauri Commands| TB
    TB -->|Events| UI
    
    MCP1 -->|Redmine API| R1[Redmine Instance 1]
    MCP2 -->|Redmine API| R2[Redmine Instance 2]
    MCP3 -->|Redmine API| R3[Redmine Instance N]
```

### レイヤー構造

```mermaid
graph LR
    subgraph "Presentation Layer"
        UI[UI Components]
        SM[State Management]
    end
    
    subgraph "API Layer"
        API[Hono REST API]
        MW[Middleware]
    end
    
    subgraph "Business Logic Layer"
        MCP[MCP Client]
        PM[Process Manager]
        CM[Config Manager]
    end
    
    subgraph "Native Layer"
        TC[Tauri Commands]
        FS[File System]
        ENC[Encryption]
    end
    
    UI --> API
    SM --> API
    API --> MCP
    API --> CM
    MCP --> PM
    CM --> TC
    TC --> FS
    TC --> ENC
```

### 通信フロー

#### アプリケーション起動フロー

```mermaid
sequenceDiagram
    participant User
    participant Tauri
    participant Hono
    participant Config
    participant UI
    
    User->>Tauri: Launch Application
    Tauri->>Config: Load Configuration
    Config-->>Tauri: Server Configurations
    Tauri->>Hono: Start Server (localhost:port)
    Hono-->>Tauri: Server Ready
    Tauri->>UI: Initialize Frontend
    UI-->>User: Display Main Window
```

#### MCPサーバー接続フロー

```mermaid
sequenceDiagram
    participant UI
    participant Hono
    participant MCPClient
    participant MCPServer
    
    UI->>Hono: POST /api/mcp/connect
    Hono->>MCPClient: Connect(config)
    MCPClient->>MCPServer: Spawn Process (stdio)
    MCPClient->>MCPServer: Initialize Request
    MCPServer-->>MCPClient: Initialize Response + Capabilities
    MCPClient-->>Hono: Connection Success + Tools
    Hono-->>UI: 200 OK + Available Tools
```

#### チケット取得フロー

```mermaid
sequenceDiagram
    participant UI
    participant Hono
    participant MCPClient
    participant MCPServer
    participant Redmine
    
    UI->>Hono: GET /api/tickets?server=id
    Hono->>MCPClient: Call Tool: list_issues
    MCPClient->>MCPServer: Tool Request (JSON-RPC)
    MCPServer->>Redmine: HTTP GET /issues.json
    Redmine-->>MCPServer: Issues JSON
    MCPServer-->>MCPClient: Tool Response
    MCPClient-->>Hono: Parsed Data
    Hono-->>UI: 200 OK + Tickets JSON
```

## Components and Interfaces

### 1. Tauri Backend (Rust)

#### 責務
- ネイティブウィンドウ管理
- ファイルシステムアクセス
- 設定データの暗号化/復号化
- Honoサーバープロセスの起動と管理
- プラットフォーム固有の機能提供

#### 主要インターフェース

```rust
// Tauri Commands
#[tauri::command]
async fn load_config() -> Result<Vec<ServerConfig>, String>

#[tauri::command]
async fn save_config(config: Vec<ServerConfig>) -> Result<(), String>

#[tauri::command]
async fn encrypt_sensitive_data(data: String) -> Result<String, String>

#[tauri::command]
async fn decrypt_sensitive_data(encrypted: String) -> Result<String, String>

#[tauri::command]
async fn get_app_data_dir() -> Result<String, String>

#[tauri::command]
async fn start_hono_server(port: u16) -> Result<String, String>
```

#### データ構造

```rust
#[derive(Serialize, Deserialize)]
struct ServerConfig {
    id: String,
    name: String,
    command: String,
    args: Vec<String>,
    env: HashMap<String, String>,
    encrypted_fields: Vec<String>,
}

#[derive(Serialize, Deserialize)]
struct AppConfig {
    servers: Vec<ServerConfig>,
    hono_port: u16,
    log_level: String,
}
```

### 2. Hono Server (TypeScript)

#### 責務
- RESTful APIエンドポイントの提供
- MCPクライアントの管理
- リクエスト/レスポンスの変換
- エラーハンドリングとロギング

#### APIエンドポイント

```typescript
// Server Configuration Management
GET    /api/servers              // List all server configurations
POST   /api/servers              // Add new server configuration
PUT    /api/servers/:id          // Update server configuration
DELETE /api/servers/:id          // Delete server configuration

// MCP Connection Management
POST   /api/mcp/connect/:id      // Connect to MCP server
POST   /api/mcp/disconnect/:id   // Disconnect from MCP server
GET    /api/mcp/status/:id       // Get connection status
GET    /api/mcp/capabilities/:id // Get server capabilities

// Redmine Data Access
GET    /api/tickets              // List tickets (query params: server_id, project_id, status_id, limit, offset)
GET    /api/tickets/:id          // Get ticket details
GET    /api/projects             // List projects
GET    /api/users                // List users
GET    /api/users/:id            // Get user details

// Health Check
GET    /health                   // Server health status
```

#### データ型定義

```typescript
interface ServerConfig {
  id: string;
  name: string;
  command: string;
  args: string[];
  env: Record<string, string>;
}

interface MCPConnection {
  serverId: string;
  process: ChildProcess;
  status: 'connected' | 'disconnected' | 'error';
  capabilities: MCPCapabilities;
  lastActivity: Date;
}

interface MCPCapabilities {
  tools: MCPTool[];
  resources: MCPResource[];
  prompts: MCPPrompt[];
}

interface APIResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}
```

### 3. MCP Client (TypeScript)

#### 責務
- MCPプロトコルの実装（JSON-RPC over stdio）
- MCPサーバープロセスの起動と管理
- メッセージのシリアライズ/デシリアライズ
- 接続状態の管理

#### 主要クラス

```typescript
class MCPClient {
  private process: ChildProcess | null;
  private messageId: number;
  private pendingRequests: Map<number, PendingRequest>;
  
  async connect(config: ServerConfig): Promise<MCPCapabilities>;
  async disconnect(): Promise<void>;
  async callTool(name: string, args: Record<string, any>): Promise<any>;
  async listTools(): Promise<MCPTool[]>;
  async getResource(uri: string): Promise<any>;
  
  private sendMessage(message: MCPMessage): Promise<any>;
  private handleStdout(data: Buffer): void;
  private handleStderr(data: Buffer): void;
  private handleProcessExit(code: number): void;
}

interface MCPMessage {
  jsonrpc: '2.0';
  id?: number;
  method: string;
  params?: any;
}

interface MCPResponse {
  jsonrpc: '2.0';
  id: number;
  result?: any;
  error?: {
    code: number;
    message: string;
    data?: any;
  };
}

interface PendingRequest {
  resolve: (value: any) => void;
  reject: (error: Error) => void;
  timeout: NodeJS.Timeout;
}
```

### 4. Frontend UI

#### 責務
- ユーザーインターフェースのレンダリング
- ユーザー入力の処理
- 状態管理
- Hono APIとの通信

#### 主要コンポーネント

```typescript
// React example (Vue/Svelte similar structure)

// App Layout
interface AppLayoutProps {
  children: React.ReactNode;
}

// Server Configuration View
interface ServerConfigViewProps {
  servers: ServerConfig[];
  onAdd: (config: ServerConfig) => void;
  onEdit: (id: string, config: ServerConfig) => void;
  onDelete: (id: string) => void;
  onConnect: (id: string) => void;
}

// Ticket List View
interface TicketListViewProps {
  serverId: string;
  tickets: Ticket[];
  loading: boolean;
  error: string | null;
  onTicketSelect: (ticketId: number) => void;
  onFilter: (filters: TicketFilters) => void;
  onSort: (field: string, direction: 'asc' | 'desc') => void;
}

// Ticket Detail View
interface TicketDetailViewProps {
  ticket: TicketDetail;
  loading: boolean;
  error: string | null;
}

// Data Models
interface Ticket {
  id: number;
  subject: string;
  status: string;
  priority: string;
  assignee: string;
  updated_on: string;
}

interface TicketDetail extends Ticket {
  description: string;
  author: string;
  created_on: string;
  custom_fields: CustomField[];
  journals: Journal[];
  attachments: Attachment[];
}

interface TicketFilters {
  status?: string;
  priority?: string;
  project_id?: number;
}
```

#### 状態管理

```typescript
// Using Context API / Zustand / Redux pattern

interface AppState {
  servers: ServerConfig[];
  activeServerId: string | null;
  tickets: Ticket[];
  selectedTicket: TicketDetail | null;
  loading: boolean;
  error: string | null;
}

interface AppActions {
  loadServers: () => Promise<void>;
  addServer: (config: ServerConfig) => Promise<void>;
  updateServer: (id: string, config: ServerConfig) => Promise<void>;
  deleteServer: (id: string) => Promise<void>;
  connectToServer: (id: string) => Promise<void>;
  loadTickets: (serverId: string, filters?: TicketFilters) => Promise<void>;
  loadTicketDetail: (ticketId: number) => Promise<void>;
}
```

## Data Models

### Configuration Data Model

```typescript
// Stored in encrypted JSON file
interface AppConfiguration {
  version: string;
  servers: ServerConfiguration[];
  preferences: UserPreferences;
}

interface ServerConfiguration {
  id: string;                    // UUID
  name: string;                  // User-friendly name
  command: string;               // Path to MCP server executable
  args: string[];                // Command line arguments
  env: EnvironmentVariables;     // Environment variables
  createdAt: string;             // ISO 8601 timestamp
  updatedAt: string;             // ISO 8601 timestamp
}

interface EnvironmentVariables {
  REDMINE_URL: string;           // Redmine instance URL
  REDMINE_API_KEY: string;       // API key (encrypted)
  [key: string]: string;         // Additional env vars
}

interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  language: string;
  honoPort: number;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}
```

### Runtime Data Model

```typescript
// MCP Connection State
interface MCPConnectionState {
  serverId: string;
  status: ConnectionStatus;
  capabilities: MCPCapabilities | null;
  error: string | null;
  connectedAt: Date | null;
  lastActivity: Date | null;
}

type ConnectionStatus = 
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'error'
  | 'reconnecting';

// Redmine Data Models (from MCP Server responses)
interface RedmineIssue {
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

interface CustomField {
  id: number;
  name: string;
  value: string | number | boolean | null;
}

interface Attachment {
  id: number;
  filename: string;
  filesize: number;
  content_type: string;
  description: string;
  content_url: string;
  author: { id: number; name: string };
  created_on: string;
}

interface Journal {
  id: number;
  user: { id: number; name: string };
  notes: string;
  created_on: string;
  details: JournalDetail[];
}

interface JournalDetail {
  property: string;
  name: string;
  old_value: string;
  new_value: string;
}

interface RedmineProject {
  id: number;
  name: string;
  identifier: string;
  description: string;
  status: number;
  is_public: boolean;
  created_on: string;
  updated_on: string;
}

interface RedmineUser {
  id: number;
  login: string;
  firstname: string;
  lastname: string;
  mail: string;
  created_on: string;
  last_login_on: string | null;
}
```

### Error Model

```typescript
interface ApplicationError {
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

enum ErrorCode {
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
```


## MCP Protocol Implementation

### Protocol Specification

MCPプロトコルは、JSON-RPC 2.0をstdio上で使用する双方向通信プロトコルです。

#### 初期化シーケンス

```json
// Client -> Server: Initialize Request
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2024-11-05",
    "capabilities": {
      "roots": {
        "listChanged": true
      }
    },
    "clientInfo": {
      "name": "redmine-desktop-client",
      "version": "1.0.0"
    }
  }
}

// Server -> Client: Initialize Response
{
  "jsonrpc": "2.0",
  "id": 1,
  "result": {
    "protocolVersion": "2024-11-05",
    "capabilities": {
      "tools": {},
      "resources": {}
    },
    "serverInfo": {
      "name": "redmine",
      "version": "1.0.0"
    }
  }
}

// Client -> Server: Initialized Notification
{
  "jsonrpc": "2.0",
  "method": "notifications/initialized"
}
```

#### ツール呼び出しシーケンス

```json
// Client -> Server: List Tools Request
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/list"
}

// Server -> Client: Tools List Response
{
  "jsonrpc": "2.0",
  "id": 2,
  "result": {
    "tools": [
      {
        "name": "list_issues",
        "description": "Retrieve a list of issues from Redmine",
        "inputSchema": {
          "type": "object",
          "properties": {
            "project_id": { "type": "integer" },
            "status_id": { "type": "string" },
            "limit": { "type": "integer", "default": 25 },
            "offset": { "type": "integer", "default": 0 }
          }
        }
      },
      {
        "name": "get_issue",
        "description": "Retrieve detailed information about a specific issue",
        "inputSchema": {
          "type": "object",
          "properties": {
            "issue_id": { "type": "integer" }
          },
          "required": ["issue_id"]
        }
      }
    ]
  }
}

// Client -> Server: Call Tool Request
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "list_issues",
    "arguments": {
      "project_id": 1,
      "status_id": "open",
      "limit": 10
    }
  }
}

// Server -> Client: Tool Call Response
{
  "jsonrpc": "2.0",
  "id": 3,
  "result": {
    "content": [
      {
        "type": "text",
        "text": "{\"issues\": [...], \"total_count\": 42}"
      }
    ]
  }
}
```

### エラーハンドリング

```json
// Error Response Format
{
  "jsonrpc": "2.0",
  "id": 3,
  "error": {
    "code": -32603,
    "message": "Internal error",
    "data": {
      "details": "Connection to Redmine failed"
    }
  }
}
```

### タイムアウトとリトライ戦略

- **接続タイムアウト**: 30秒
- **ツール呼び出しタイムアウト**: 60秒
- **リトライ戦略**: 指数バックオフ（初回1秒、最大3回）
- **ハートビート**: 60秒ごとにping/pong

## Security Considerations

### 設定データの暗号化

```rust
// Tauri backend encryption using platform keychain
use keyring::Entry;

fn encrypt_api_key(api_key: &str, server_id: &str) -> Result<String, Error> {
    let entry = Entry::new("redmine-desktop-client", server_id)?;
    entry.set_password(api_key)?;
    Ok(server_id.to_string())
}

fn decrypt_api_key(server_id: &str) -> Result<String, Error> {
    let entry = Entry::new("redmine-desktop-client", server_id)?;
    entry.get_password()
}
```

### セキュリティ対策

1. **機密情報の保護**
   - API keyはプラットフォームのkeychainに保存
   - 設定ファイルには暗号化された参照のみ保存
   - メモリ内の機密情報は使用後即座にクリア

2. **プロセス分離**
   - MCPサーバーは独立したプロセスとして実行
   - stdio通信のみ許可、ネットワークアクセスなし
   - サンドボックス環境での実行

3. **入力検証**
   - すべてのユーザー入力を検証
   - コマンドインジェクション対策
   - パス traversal 対策

4. **通信セキュリティ**
   - Hono serverはlocalhostのみバインド
   - CORS設定で外部アクセス拒否
   - CSP（Content Security Policy）の適用

## Performance Optimization

### 1. 仮想スクロール

大量のチケットリストを効率的に表示するため、仮想スクロールを実装：

```typescript
// React Virtual example
import { useVirtualizer } from '@tanstack/react-virtual';

function TicketList({ tickets }: { tickets: Ticket[] }) {
  const parentRef = useRef<HTMLDivElement>(null);
  
  const virtualizer = useVirtualizer({
    count: tickets.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 60, // Estimated row height
    overscan: 5, // Render 5 extra items
  });
  
  return (
    <div ref={parentRef} style={{ height: '600px', overflow: 'auto' }}>
      <div style={{ height: `${virtualizer.getTotalSize()}px` }}>
        {virtualizer.getVirtualItems().map((virtualItem) => (
          <TicketRow
            key={tickets[virtualItem.index].id}
            ticket={tickets[virtualItem.index]}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              transform: `translateY(${virtualItem.start}px)`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
```

### 2. データキャッシング

```typescript
// Simple in-memory cache with TTL
class DataCache<T> {
  private cache = new Map<string, CacheEntry<T>>();
  private ttl: number;
  
  constructor(ttlSeconds: number = 300) {
    this.ttl = ttlSeconds * 1000;
  }
  
  set(key: string, value: T): void {
    this.cache.set(key, {
      value,
      timestamp: Date.now(),
    });
  }
  
  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    
    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }
    
    return entry.value;
  }
  
  clear(): void {
    this.cache.clear();
  }
}

interface CacheEntry<T> {
  value: T;
  timestamp: number;
}

// Usage in Hono server
const ticketCache = new DataCache<RedmineIssue[]>(300); // 5 minutes TTL
```

### 3. 並行処理

```typescript
// Parallel MCP tool calls
async function loadDashboardData(serverId: string): Promise<DashboardData> {
  const mcpClient = getMCPClient(serverId);
  
  // Execute multiple tool calls in parallel
  const [issues, projects, users] = await Promise.all([
    mcpClient.callTool('list_issues', { limit: 10 }),
    mcpClient.callTool('list_projects', {}),
    mcpClient.callTool('list_users', {}),
  ]);
  
  return {
    recentIssues: JSON.parse(issues.content[0].text),
    projects: JSON.parse(projects.content[0].text),
    users: JSON.parse(users.content[0].text),
  };
}
```

### 4. 遅延ロード

```typescript
// Lazy load ticket details only when needed
function TicketDetailView({ ticketId }: { ticketId: number }) {
  const [detail, setDetail] = useState<TicketDetail | null>(null);
  const [loading, setLoading] = useState(false);
  
  useEffect(() => {
    let cancelled = false;
    
    async function loadDetail() {
      setLoading(true);
      try {
        const response = await fetch(`/api/tickets/${ticketId}`);
        const data = await response.json();
        if (!cancelled) {
          setDetail(data);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    
    loadDetail();
    
    return () => {
      cancelled = true;
    };
  }, [ticketId]);
  
  if (loading) return <LoadingSpinner />;
  if (!detail) return null;
  
  return <TicketDetailContent detail={detail} />;
}
```

### パフォーマンス目標

- アプリケーション起動: 3秒以内
- Hono API応答時間: 100ms以内（MCP通信除く）
- UI更新: 16ms以内（60 FPS維持）
- 1000件のチケットリスト表示: スムーズなスクロール
- メモリ使用量: 200MB以下（アイドル時）


## Correctness Properties

A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.

### Property 1: Configuration Validation

*For any* server configuration input (valid or invalid), the validation function should correctly identify invalid configurations and reject them with specific field-level error messages, while accepting all valid configurations.

**Validates: Requirements 2.2, 7.4, 8.3**

### Property 2: Configuration Persistence Round-Trip

*For any* valid server configuration, saving it to storage and then loading it back should produce an equivalent configuration with all fields preserved.

**Validates: Requirements 2.3, 2.4, 8.1**

### Property 3: Configuration Update Persistence

*For any* existing server configuration and any valid update, applying the update and reloading the configuration should reflect the changes accurately.

**Validates: Requirements 2.5**

### Property 4: Configuration Deletion

*For any* existing server configuration, after deletion, the configuration should not appear in the list of configurations and should not be loadable from storage.

**Validates: Requirements 2.6, 2.7**

### Property 5: Sensitive Data Encryption

*For any* server configuration containing sensitive fields (API keys, passwords), the data stored on disk should not contain plaintext sensitive values.

**Validates: Requirements 8.2**

### Property 6: Configuration Backup Creation

*For any* configuration modification operation, a backup of the previous configuration state should exist before the modification is applied.

**Validates: Requirements 8.5**

### Property 7: MCP Connection Establishment

*For any* valid server configuration, initiating a connection should result in a successful stdio process spawn, proper MCP initialization handshake, and storage of server capabilities.

**Validates: Requirements 3.1, 3.2, 3.3**

### Property 8: MCP Connection State Independence

*For any* set of configured MCP servers, the connection state of one server should not affect the connection state of other servers.

**Validates: Requirements 3.5**

### Property 9: MCP Process Cleanup

*For any* connected MCP server, after disconnection, the associated stdio process should be terminated and no longer appear in the process list.

**Validates: Requirements 3.6**

### Property 10: MCP Tool Invocation

*For any* connected MCP server and any valid tool request, the Hono server should correctly invoke the MCP tool and return the response.

**Validates: Requirements 4.1**

### Property 11: MCP Response Parsing

*For any* valid MCP server response, the Hono server should successfully parse it and produce valid JSON output.

**Validates: Requirements 4.2**

### Property 12: Ticket List Sorting

*For any* list of tickets and any valid sort field (ID, status, priority, updated date), the sorted list should be correctly ordered according to the specified field and direction.

**Validates: Requirements 4.4**

### Property 13: Ticket List Filtering

*For any* list of tickets and any filter criteria (status, priority), all tickets in the filtered result should match the filter criteria, and no matching tickets should be excluded.

**Validates: Requirements 4.5**

### Property 14: Ticket Rendering Completeness

*For any* ticket data (list view or detail view), the rendered output should contain all required fields specified for that view (ticket ID, subject, status, priority for list; description, author, assignee, dates, custom fields for detail).

**Validates: Requirements 4.3, 5.2, 5.4**

### Property 15: Comment Chronological Ordering

*For any* set of ticket comments, the displayed comments should be sorted in chronological order by creation timestamp.

**Validates: Requirements 5.3**

### Property 16: API CRUD Operations

*For any* valid server configuration, the Hono API endpoints should support the complete CRUD cycle: POST to create, GET to retrieve, PUT to update, and DELETE to remove configurations.

**Validates: Requirements 6.1, 6.2, 6.3, 6.4**

### Property 17: API Connection Endpoint

*For any* valid server ID, the POST /api/mcp/connect endpoint should initiate a connection and return success or appropriate error.

**Validates: Requirements 6.5**

### Property 18: API Ticket Retrieval

*For any* connected MCP server, the GET /api/tickets endpoint should return a list of tickets, and GET /api/tickets/:id should return ticket details for valid ticket IDs.

**Validates: Requirements 6.6, 6.7**

### Property 19: API Error Responses

*For any* API request that results in an error, the response should include an appropriate HTTP status code and a descriptive error message.

**Validates: Requirements 6.8**

### Property 20: Error Logging

*For any* error that occurs in the application, an entry should be written to the log file with timestamp, error details, and context information.

**Validates: Requirements 7.5**

### Property 21: Platform-Specific File Paths

*For any* platform (macOS, Windows, Linux), the configuration file path should follow the platform's standard conventions for application data storage.

**Validates: Requirements 9.2**

### Property 22: Platform-Specific Process Management

*For any* platform, spawning and terminating MCP server processes should work correctly using platform-appropriate process management APIs.

**Validates: Requirements 9.4**

### Property 23: Loading State During Async Operations

*For any* asynchronous data retrieval operation, the UI loading state should be true during the operation and false after completion or error.

**Validates: Requirements 10.2**

### Property 24: Virtual Scrolling Activation

*For any* ticket list exceeding a threshold size (e.g., 100 items), virtual scrolling should be active to optimize rendering performance.

**Validates: Requirements 10.5**


## Error Handling

### エラー分類と処理戦略

#### 1. Configuration Errors

**発生箇所**: 設定ファイルの読み込み、保存、検証時

**エラータイプ**:
- `CONFIG_LOAD_FAILED`: 設定ファイルの読み込み失敗
- `CONFIG_SAVE_FAILED`: 設定ファイルの保存失敗
- `CONFIG_VALIDATION_FAILED`: 設定データの検証失敗
- `CONFIG_ENCRYPTION_FAILED`: 暗号化/復号化失敗

**処理戦略**:
```typescript
async function loadConfiguration(): Promise<AppConfiguration> {
  try {
    const configPath = await getConfigPath();
    const encrypted = await readFile(configPath);
    const decrypted = await decryptConfig(encrypted);
    const config = JSON.parse(decrypted);
    
    // Validate schema
    if (!validateConfigSchema(config)) {
      throw new ApplicationError({
        code: ErrorCode.CONFIG_VALIDATION_FAILED,
        message: 'Configuration file has invalid structure',
        details: getValidationErrors(config),
      });
    }
    
    return config;
  } catch (error) {
    if (error instanceof ApplicationError) {
      throw error;
    }
    
    // File not found or corrupted - create default config
    logger.warn('Configuration load failed, creating default', { error });
    const defaultConfig = createDefaultConfig();
    await saveConfiguration(defaultConfig);
    return defaultConfig;
  }
}
```

**ユーザーへの通知**:
- エラーダイアログで詳細を表示
- 自動的にデフォルト設定で復旧
- ログファイルに詳細を記録

#### 2. MCP Connection Errors

**発生箇所**: MCPサーバーへの接続、通信時

**エラータイプ**:
- `MCP_CONNECTION_FAILED`: 接続失敗
- `MCP_PROCESS_SPAWN_FAILED`: プロセス起動失敗
- `MCP_PROTOCOL_ERROR`: プロトコルエラー
- `MCP_TIMEOUT`: タイムアウト
- `MCP_SERVER_ERROR`: サーバー側エラー

**処理戦略**:
```typescript
class MCPClient {
  async connect(config: ServerConfig): Promise<MCPCapabilities> {
    try {
      // Spawn process with timeout
      this.process = await this.spawnProcess(config, { timeout: 30000 });
      
      // Initialize with retry
      const capabilities = await this.initializeWithRetry(3);
      
      return capabilities;
    } catch (error) {
      // Clean up process if spawned
      if (this.process) {
        this.process.kill();
        this.process = null;
      }
      
      // Classify error
      if (error instanceof TimeoutError) {
        throw new ApplicationError({
          code: ErrorCode.MCP_TIMEOUT,
          message: 'MCP server connection timeout',
          details: { config: config.name, timeout: 30000 },
        });
      }
      
      if (error instanceof ProcessSpawnError) {
        throw new ApplicationError({
          code: ErrorCode.MCP_PROCESS_SPAWN_FAILED,
          message: 'Failed to start MCP server process',
          details: { command: config.command, error: error.message },
        });
      }
      
      throw new ApplicationError({
        code: ErrorCode.MCP_CONNECTION_FAILED,
        message: 'MCP server connection failed',
        details: { config: config.name, error: error.message },
      });
    }
  }
  
  private async initializeWithRetry(maxRetries: number): Promise<MCPCapabilities> {
    let lastError: Error;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await this.initialize();
      } catch (error) {
        lastError = error;
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt - 1) * 1000; // Exponential backoff
          await sleep(delay);
        }
      }
    }
    
    throw lastError!;
  }
}
```

**ユーザーへの通知**:
- 接続失敗時に詳細なエラーメッセージを表示
- リトライボタンを提供
- 設定の確認を促すヘルプテキスト

#### 3. API Errors

**発生箇所**: Hono APIエンドポイント

**エラータイプ**:
- `API_REQUEST_FAILED`: リクエスト処理失敗
- `API_VALIDATION_FAILED`: リクエストデータ検証失敗
- `API_UNAUTHORIZED`: 認証失敗
- `API_NOT_FOUND`: リソース不存在

**処理戦略**:
```typescript
// Hono error middleware
app.use('*', async (c, next) => {
  try {
    await next();
  } catch (error) {
    logger.error('API error', { error, path: c.req.path });
    
    if (error instanceof ApplicationError) {
      const statusCode = getHttpStatusCode(error.code);
      return c.json({
        success: false,
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
      }, statusCode);
    }
    
    // Unknown error
    return c.json({
      success: false,
      error: {
        code: ErrorCode.UNKNOWN_ERROR,
        message: 'Internal server error',
      },
    }, 500);
  }
});

function getHttpStatusCode(errorCode: ErrorCode): number {
  const mapping: Record<ErrorCode, number> = {
    [ErrorCode.API_VALIDATION_FAILED]: 400,
    [ErrorCode.API_UNAUTHORIZED]: 401,
    [ErrorCode.API_NOT_FOUND]: 404,
    [ErrorCode.MCP_TIMEOUT]: 504,
    // ... other mappings
  };
  
  return mapping[errorCode] || 500;
}
```

**ユーザーへの通知**:
- UIにエラーメッセージを表示
- 適切なHTTPステータスコードを返す
- 詳細情報をログに記録

#### 4. Redmine API Errors

**発生箇所**: MCPサーバー経由のRedmine API呼び出し

**エラータイプ**:
- `REDMINE_AUTH_FAILED`: 認証失敗
- `REDMINE_PERMISSION_DENIED`: 権限不足
- `REDMINE_NOT_FOUND`: リソース不存在
- `REDMINE_CONNECTION_FAILED`: 接続失敗

**処理戦略**:
```typescript
async function handleRedmineError(mcpResponse: string): Promise<never> {
  // MCP server returns errors as text with "Error: " prefix
  if (mcpResponse.startsWith('Error: ')) {
    const errorMessage = mcpResponse.substring(7);
    
    if (errorMessage.includes('Authentication failed')) {
      throw new ApplicationError({
        code: ErrorCode.REDMINE_AUTH_FAILED,
        message: 'Redmine authentication failed. Please check your API key.',
        details: { originalError: errorMessage },
      });
    }
    
    if (errorMessage.includes('Permission denied')) {
      throw new ApplicationError({
        code: ErrorCode.REDMINE_PERMISSION_DENIED,
        message: 'Permission denied. You do not have access to this resource.',
        details: { originalError: errorMessage },
      });
    }
    
    if (errorMessage.includes('not found')) {
      throw new ApplicationError({
        code: ErrorCode.REDMINE_NOT_FOUND,
        message: 'Resource not found.',
        details: { originalError: errorMessage },
      });
    }
    
    if (errorMessage.includes('Connection failed')) {
      throw new ApplicationError({
        code: ErrorCode.REDMINE_CONNECTION_FAILED,
        message: 'Cannot connect to Redmine server. Please check the URL.',
        details: { originalError: errorMessage },
      });
    }
    
    // Generic error
    throw new ApplicationError({
      code: ErrorCode.UNKNOWN_ERROR,
      message: errorMessage,
    });
  }
  
  throw new Error('Unexpected response format');
}
```

**ユーザーへの通知**:
- 認証エラー時は設定画面へ誘導
- 権限エラー時は管理者への連絡を促す
- 接続エラー時はURL確認を促す

### エラーロギング

```typescript
// Winston logger configuration
import winston from 'winston';

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    // Write all logs to file
    new winston.transports.File({
      filename: path.join(appDataDir, 'logs', 'error.log'),
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
    new winston.transports.File({
      filename: path.join(appDataDir, 'logs', 'combined.log'),
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
  ],
});

// Add console transport in development
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    ),
  }));
}
```

### エラー回復戦略

| エラータイプ | 自動回復 | ユーザーアクション | データ保護 |
|------------|---------|------------------|----------|
| 設定ファイル破損 | デフォルト設定で起動 | 設定を再入力 | バックアップから復元可能 |
| MCP接続失敗 | 3回リトライ | 設定確認、手動リトライ | 影響なし |
| Redmine認証失敗 | なし | API key再設定 | 影響なし |
| ネットワークタイムアウト | なし | リトライボタン | 影響なし |
| プロセス起動失敗 | なし | コマンドパス確認 | 影響なし |

## Testing Strategy

### テスト構成

本プロジェクトでは、ユニットテストとプロパティベーステストの両方を使用して包括的なテストカバレッジを実現します。

#### ユニットテスト

**目的**: 特定の例、エッジケース、エラー条件の検証

**対象**:
- 個別関数の動作確認
- エッジケースの処理
- エラーハンドリング
- コンポーネント間の統合ポイント

**フレームワーク**:
- **TypeScript/JavaScript**: Vitest
- **Rust**: cargo test
- **React/Vue/Svelte**: Testing Library

**例**:
```typescript
// Unit test example
describe('ServerConfig validation', () => {
  it('should reject empty server name', () => {
    const config = { name: '', command: 'python', args: [] };
    const result = validateServerConfig(config);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('name is required');
  });
  
  it('should accept valid configuration', () => {
    const config = {
      name: 'Test Server',
      command: 'python',
      args: ['-m', 'server'],
      env: { API_KEY: 'test' },
    };
    const result = validateServerConfig(config);
    expect(result.valid).toBe(true);
  });
  
  it('should handle missing command', () => {
    const config = { name: 'Test', command: '', args: [] };
    const result = validateServerConfig(config);
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('command is required');
  });
});
```

#### プロパティベーステスト

**目的**: 全入力空間にわたる普遍的な性質の検証

**対象**:
- データ変換の正確性
- 不変条件の維持
- ラウンドトリップ性質
- ソート・フィルタリングの正確性

**フレームワーク**: fast-check (TypeScript/JavaScript)

**設定**: 各プロパティテストは最低100回の反復実行

**タグ形式**: `Feature: redmine-desktop-client, Property {number}: {property_text}`

**例**:
```typescript
import fc from 'fast-check';

// Property test example
describe('Property Tests', () => {
  // Feature: redmine-desktop-client, Property 2: Configuration Persistence Round-Trip
  it('should preserve configuration through save/load cycle', async () => {
    await fc.assert(
      fc.asyncProperty(
        serverConfigArbitrary(),
        async (config) => {
          // Save configuration
          await saveConfiguration([config]);
          
          // Load configuration
          const loaded = await loadConfiguration();
          
          // Should be equivalent
          expect(loaded.servers).toHaveLength(1);
          expect(loaded.servers[0]).toEqual(config);
        }
      ),
      { numRuns: 100 }
    );
  });
  
  // Feature: redmine-desktop-client, Property 12: Ticket List Sorting
  it('should correctly sort tickets by any field', () => {
    fc.assert(
      fc.property(
        fc.array(ticketArbitrary()),
        fc.constantFrom('id', 'status', 'priority', 'updated_on'),
        fc.constantFrom('asc', 'desc'),
        (tickets, field, direction) => {
          const sorted = sortTickets(tickets, field, direction);
          
          // Check if sorted correctly
          for (let i = 0; i < sorted.length - 1; i++) {
            const a = sorted[i][field];
            const b = sorted[i + 1][field];
            
            if (direction === 'asc') {
              expect(a <= b).toBe(true);
            } else {
              expect(a >= b).toBe(true);
            }
          }
        }
      ),
      { numRuns: 100 }
    );
  });
  
  // Feature: redmine-desktop-client, Property 13: Ticket List Filtering
  it('should only return tickets matching filter criteria', () => {
    fc.assert(
      fc.property(
        fc.array(ticketArbitrary()),
        ticketFilterArbitrary(),
        (tickets, filter) => {
          const filtered = filterTickets(tickets, filter);
          
          // All filtered tickets should match criteria
          filtered.forEach(ticket => {
            if (filter.status) {
              expect(ticket.status).toBe(filter.status);
            }
            if (filter.priority) {
              expect(ticket.priority).toBe(filter.priority);
            }
          });
          
          // No matching tickets should be excluded
          const matchingTickets = tickets.filter(ticket => {
            if (filter.status && ticket.status !== filter.status) return false;
            if (filter.priority && ticket.priority !== filter.priority) return false;
            return true;
          });
          
          expect(filtered).toHaveLength(matchingTickets.length);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Arbitrary generators
function serverConfigArbitrary() {
  return fc.record({
    id: fc.uuid(),
    name: fc.string({ minLength: 1, maxLength: 50 }),
    command: fc.string({ minLength: 1 }),
    args: fc.array(fc.string()),
    env: fc.dictionary(fc.string(), fc.string()),
  });
}

function ticketArbitrary() {
  return fc.record({
    id: fc.integer({ min: 1 }),
    subject: fc.string({ minLength: 1 }),
    status: fc.constantFrom('open', 'in_progress', 'closed'),
    priority: fc.constantFrom('low', 'normal', 'high', 'urgent'),
    updated_on: fc.date().map(d => d.toISOString()),
  });
}

function ticketFilterArbitrary() {
  return fc.record({
    status: fc.option(fc.constantFrom('open', 'in_progress', 'closed')),
    priority: fc.option(fc.constantFrom('low', 'normal', 'high', 'urgent')),
  });
}
```

### テストカバレッジ目標

- **ユニットテスト**: 80%以上のコードカバレッジ
- **プロパティテスト**: 全Correctness Propertiesをカバー
- **統合テスト**: 主要なユーザーフロー（起動、接続、チケット表示）
- **E2Eテスト**: クリティカルパス（設定追加→接続→チケット閲覧）

### テスト実行環境

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "test:ui": "vitest --ui"
  }
}
```

### CI/CD統合

```yaml
# GitHub Actions example
name: Test

on: [push, pull_request]

jobs:
  test:
    runs-on: ${{ matrix.os }}
    strategy:
      matrix:
        os: [ubuntu-latest, macos-latest, windows-latest]
        node-version: [18.x, 20.x]
    
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: ${{ matrix.node-version }}
      - run: npm ci
      - run: npm test
      - run: npm run test:coverage
      - uses: codecov/codecov-action@v3
```

### テストデータ管理

- **モックMCPサーバー**: テスト用の軽量MCPサーバー実装
- **フィクスチャ**: 典型的なRedmineレスポンスのJSONファイル
- **ファクトリー**: テストデータ生成用のヘルパー関数

```typescript
// Test fixtures
export const mockRedmineIssues = {
  issues: [
    {
      id: 1,
      subject: 'Test issue',
      status: { id: 1, name: 'New' },
      priority: { id: 2, name: 'Normal' },
      // ... other fields
    },
  ],
  total_count: 1,
};

// Mock MCP server for testing
class MockMCPServer {
  async callTool(name: string, args: any): Promise<any> {
    if (name === 'list_issues') {
      return {
        content: [{ type: 'text', text: JSON.stringify(mockRedmineIssues) }],
      };
    }
    throw new Error(`Unknown tool: ${name}`);
  }
}
```

