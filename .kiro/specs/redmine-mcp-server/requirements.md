# Requirements Document

## Introduction

Redmine MCP Serverは、Model Context Protocol (MCP)を通じてRedmineのREST APIにアクセスするためのPython製サーバーです。AIエージェント（Claude等）がRedmineのチケット情報を参照できるようにし、プロジェクト管理業務を効率化します。初期バージョンでは参照系APIのみを実装し、Mac環境での動作を前提とします。

## Glossary

- **MCP_Server**: Model Context Protocolに準拠したサーバー実装
- **Redmine_API**: RedmineのREST APIエンドポイント群
- **API_Client**: Redmine APIへのHTTPリクエストを行うクライアント
- **Tool**: MCPプロトコルで定義される、AIエージェントが呼び出せる機能単位
- **Issue**: Redmineにおけるチケット（タスク、バグ等）
- **Project**: Redmineのプロジェクト
- **User**: Redmineのユーザーアカウント
- **Configuration**: サーバーの設定情報（API URL、認証キー等）

## Requirements

### Requirement 1: サーバー初期化と設定管理

**User Story:** As a developer, I want to configure the MCP server with Redmine connection details, so that the server can authenticate and communicate with my Redmine instance.

#### Acceptance Criteria

1. WHEN the server starts, THE MCP_Server SHALL load configuration from environment variables
2. THE Configuration SHALL include Redmine URL, API key, and optional SSL verification settings
3. WHEN required configuration is missing, THE MCP_Server SHALL raise a descriptive error and prevent startup
4. THE MCP_Server SHALL validate the Redmine URL format before attempting connections
5. WHERE SSL verification is disabled, THE MCP_Server SHALL log a security warning

### Requirement 2: Redmine API認証

**User Story:** As a system, I want to authenticate with Redmine using an API key, so that I can access protected resources securely.

#### Acceptance Criteria

1. WHEN making API requests, THE API_Client SHALL include the API key in the X-Redmine-API-Key header
2. IF authentication fails, THEN THE API_Client SHALL return a clear authentication error
3. THE API_Client SHALL support both HTTP and HTTPS connections to Redmine
4. WHEN SSL verification is enabled, THE API_Client SHALL validate server certificates

### Requirement 3: チケット一覧取得

**User Story:** As an AI agent, I want to retrieve a list of issues from Redmine, so that I can understand current project status and tasks.

#### Acceptance Criteria

1. THE MCP_Server SHALL provide a Tool named "list_issues" for retrieving issues
2. WHEN list_issues is called without parameters, THE Tool SHALL return all accessible issues
3. WHERE a project_id is provided, THE Tool SHALL filter issues by that project
4. WHERE a status filter is provided, THE Tool SHALL return only issues matching that status
5. WHEN the API request succeeds, THE Tool SHALL return issue data including id, subject, status, priority, assigned user, and dates
6. IF the API request fails, THEN THE Tool SHALL return a descriptive error message
7. THE Tool SHALL support pagination parameters (limit and offset)

### Requirement 4: チケット詳細取得

**User Story:** As an AI agent, I want to retrieve detailed information about a specific issue, so that I can provide comprehensive answers about that task.

#### Acceptance Criteria

1. THE MCP_Server SHALL provide a Tool named "get_issue" for retrieving issue details
2. WHEN get_issue is called with an issue_id, THE Tool SHALL return complete issue information
3. THE Tool SHALL include issue description, custom fields, journals (history), and attachments metadata
4. IF the issue_id does not exist, THEN THE Tool SHALL return a not found error
5. IF the user lacks permission to view the issue, THEN THE Tool SHALL return a permission denied error

### Requirement 5: プロジェクト一覧取得

**User Story:** As an AI agent, I want to retrieve a list of projects from Redmine, so that I can help users navigate and filter by project.

#### Acceptance Criteria

1. THE MCP_Server SHALL provide a Tool named "list_projects" for retrieving projects
2. WHEN list_projects is called, THE Tool SHALL return all accessible projects
3. THE Tool SHALL return project data including id, name, identifier, description, and status
4. WHEN the API request succeeds, THE Tool SHALL return projects in a structured format

### Requirement 6: ユーザー情報取得

**User Story:** As an AI agent, I want to retrieve user information from Redmine, so that I can identify who is assigned to tasks and provide context about team members.

#### Acceptance Criteria

1. THE MCP_Server SHALL provide a Tool named "get_user" for retrieving user details
2. WHEN get_user is called with a user_id, THE Tool SHALL return user information including name, email, and role
3. IF the user_id does not exist, THEN THE Tool SHALL return a not found error
4. THE MCP_Server SHALL provide a Tool named "list_users" for retrieving all users
5. WHEN list_users is called, THE Tool SHALL return all accessible users

### Requirement 7: エラーハンドリング

**User Story:** As a developer, I want clear error messages when API calls fail, so that I can quickly diagnose and fix issues.

#### Acceptance Criteria

1. WHEN a network error occurs, THE API_Client SHALL return a connection error with details
2. WHEN Redmine returns an HTTP error status, THE API_Client SHALL return the status code and error message
3. WHEN JSON parsing fails, THE API_Client SHALL return a parsing error
4. WHEN rate limiting occurs, THE API_Client SHALL return a rate limit error with retry information
5. THE MCP_Server SHALL log all errors with sufficient context for debugging

### Requirement 8: 非同期処理

**User Story:** As a system, I want to handle API requests asynchronously, so that the server remains responsive under load.

#### Acceptance Criteria

1. THE API_Client SHALL use async/await patterns for all HTTP requests
2. THE MCP_Server SHALL support concurrent tool invocations
3. WHEN multiple requests are made simultaneously, THE API_Client SHALL handle them without blocking

### Requirement 9: データ形式とバリデーション

**User Story:** As a developer, I want structured and validated data from the MCP server, so that I can rely on consistent data formats.

#### Acceptance Criteria

1. THE MCP_Server SHALL validate all input parameters before making API calls
2. WHEN invalid parameters are provided, THE MCP_Server SHALL return a validation error
3. THE MCP_Server SHALL serialize Redmine API responses into JSON format
4. THE MCP_Server SHALL handle missing or null fields gracefully in API responses

### Requirement 10: MCP プロトコル準拠

**User Story:** As an MCP client, I want the server to follow MCP protocol specifications, so that I can integrate it with any MCP-compatible AI agent.

#### Acceptance Criteria

1. THE MCP_Server SHALL implement the MCP protocol specification for tool definitions
2. THE MCP_Server SHALL provide tool schemas with parameter descriptions and types
3. WHEN a tool is invoked, THE MCP_Server SHALL return results in MCP-compliant format
4. THE MCP_Server SHALL support MCP protocol initialization and capability negotiation
