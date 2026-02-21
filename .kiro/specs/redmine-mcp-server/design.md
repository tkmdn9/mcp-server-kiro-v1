# Design Document

## Overview

Redmine MCP Serverは、FastMCPフレームワークを使用してMCPプロトコルに準拠したサーバーを実装します。httpxライブラリを使用してRedmine REST APIと非同期通信を行い、Pydanticでデータバリデーションを実施します。サーバーはスタンドアロンプロセスとして動作し、MCPクライアント（Claude等）からstdio経由で呼び出されます。

## Architecture

### システム構成

```
┌─────────────────┐
│  MCP Client     │
│  (Claude/Kiro)  │
└────────┬────────┘
         │ stdio
         │ (MCP Protocol)
         ▼
┌─────────────────┐
│  FastMCP Server │
│  ┌───────────┐  │
│  │ Tools     │  │
│  │ Registry  │  │
│  └─────┬─────┘  │
│        │        │
│  ┌─────▼─────┐  │
│  │ Redmine   │  │
│  │ Client    │  │
│  └─────┬─────┘  │
└────────┼────────┘
         │ HTTPS
         │ (REST API)
         ▼
┌─────────────────┐
│  Redmine Server │
└─────────────────┘
```

### レイヤー構成

1. **MCP Protocol Layer** (FastMCP)
   - MCPプロトコルのハンドリング
   - ツール定義とスキーマ管理
   - リクエスト/レスポンスのシリアライゼーション

2. **Business Logic Layer** (Tools)
   - 各ツールの実装
   - パラメータバリデーション
   - エラーハンドリング

3. **API Client Layer** (RedmineClient)
   - HTTP通信の抽象化
   - 認証ヘッダーの管理
   - レスポンスパース

4. **Configuration Layer**
   - 環境変数の読み込み
   - 設定値のバリデーション

## Components and Interfaces

### 1. Configuration Module

**責務**: 環境変数から設定を読み込み、バリデーションを行う

```python
from pydantic import BaseModel, HttpUrl, Field
from typing import Optional

class RedmineConfig(BaseModel):
    """Redmine接続設定"""
    url: HttpUrl = Field(..., description="Redmine instance URL")
    api_key: str = Field(..., min_length=40, description="Redmine API key")
    verify_ssl: bool = Field(default=True, description="Verify SSL certificates")
    timeout: int = Field(default=30, description="Request timeout in seconds")
    
    @classmethod
    def from_env(cls) -> "RedmineConfig":
        """環境変数から設定を読み込む"""
        import os
        from dotenv import load_dotenv
        
        load_dotenv()
        
        return cls(
            url=os.environ["REDMINE_URL"],
            api_key=os.environ["REDMINE_API_KEY"],
            verify_ssl=os.getenv("REDMINE_VERIFY_SSL", "true").lower() == "true",
            timeout=int(os.getenv("REDMINE_TIMEOUT", "30"))
        )
```

### 2. Redmine API Client

**責務**: Redmine REST APIとの通信を抽象化

```python
import httpx
from typing import Dict, Any, Optional, List

class RedmineClient:
    """Redmine API クライアント"""
    
    def __init__(self, config: RedmineConfig):
        self.config = config
        self.base_url = str(config.url).rstrip('/')
        self.headers = {
            "X-Redmine-API-Key": config.api_key,
            "Content-Type": "application/json"
        }
    
    async def _request(
        self,
        method: str,
        endpoint: str,
        params: Optional[Dict[str, Any]] = None,
        json_data: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """共通リクエストメソッド"""
        url = f"{self.base_url}{endpoint}"
        
        async with httpx.AsyncClient(
            verify=self.config.verify_ssl,
            timeout=self.config.timeout
        ) as client:
            response = await client.request(
                method=method,
                url=url,
                headers=self.headers,
                params=params,
                json=json_data
            )
            response.raise_for_status()
            return response.json()
    
    async def get_issues(
        self,
        project_id: Optional[int] = None,
        status_id: Optional[str] = None,
        limit: int = 25,
        offset: int = 0
    ) -> Dict[str, Any]:
        """チケット一覧を取得"""
        params = {"limit": limit, "offset": offset}
        if project_id:
            params["project_id"] = project_id
        if status_id:
            params["status_id"] = status_id
        
        return await self._request("GET", "/issues.json", params=params)
    
    async def get_issue(self, issue_id: int) -> Dict[str, Any]:
        """チケット詳細を取得"""
        return await self._request(
            "GET",
            f"/issues/{issue_id}.json",
            params={"include": "journals,attachments"}
        )
    
    async def get_projects(self) -> Dict[str, Any]:
        """プロジェクト一覧を取得"""
        return await self._request("GET", "/projects.json")
    
    async def get_user(self, user_id: int) -> Dict[str, Any]:
        """ユーザー詳細を取得"""
        return await self._request("GET", f"/users/{user_id}.json")
    
    async def get_users(self) -> Dict[str, Any]:
        """ユーザー一覧を取得"""
        return await self._request("GET", "/users.json")
```

### 3. MCP Tools

**責務**: FastMCPのデコレータを使用してツールを定義

```python
from mcp.server.fastmcp import FastMCP
from typing import Optional

# サーバーインスタンス作成
mcp = FastMCP("redmine")

# グローバルクライアント（初期化時に設定）
redmine_client: Optional[RedmineClient] = None

@mcp.tool()
async def list_issues(
    project_id: Optional[int] = None,
    status_id: Optional[str] = None,
    limit: int = 25,
    offset: int = 0
) -> str:
    """
    Redmineからチケット一覧を取得します。
    
    Args:
        project_id: プロジェクトIDでフィルタ（オプション）
        status_id: ステータスIDでフィルタ（オプション、'open'/'closed'/'*'）
        limit: 取得件数（デフォルト: 25）
        offset: オフセット（デフォルト: 0）
    
    Returns:
        チケット一覧のJSON文字列
    """
    try:
        result = await redmine_client.get_issues(
            project_id=project_id,
            status_id=status_id,
            limit=limit,
            offset=offset
        )
        return json.dumps(result, ensure_ascii=False, indent=2)
    except httpx.HTTPStatusError as e:
        return f"Error: HTTP {e.response.status_code} - {e.response.text}"
    except Exception as e:
        return f"Error: {str(e)}"

@mcp.tool()
async def get_issue(issue_id: int) -> str:
    """
    指定されたIDのチケット詳細を取得します。
    
    Args:
        issue_id: チケットID
    
    Returns:
        チケット詳細のJSON文字列
    """
    try:
        result = await redmine_client.get_issue(issue_id)
        return json.dumps(result, ensure_ascii=False, indent=2)
    except httpx.HTTPStatusError as e:
        if e.response.status_code == 404:
            return f"Error: Issue #{issue_id} not found"
        elif e.response.status_code == 403:
            return f"Error: Permission denied for issue #{issue_id}"
        return f"Error: HTTP {e.response.status_code} - {e.response.text}"
    except Exception as e:
        return f"Error: {str(e)}"

@mcp.tool()
async def list_projects() -> str:
    """
    Redmineからプロジェクト一覧を取得します。
    
    Returns:
        プロジェクト一覧のJSON文字列
    """
    try:
        result = await redmine_client.get_projects()
        return json.dumps(result, ensure_ascii=False, indent=2)
    except Exception as e:
        return f"Error: {str(e)}"

@mcp.tool()
async def get_user(user_id: int) -> str:
    """
    指定されたIDのユーザー情報を取得します。
    
    Args:
        user_id: ユーザーID
    
    Returns:
        ユーザー情報のJSON文字列
    """
    try:
        result = await redmine_client.get_user(user_id)
        return json.dumps(result, ensure_ascii=False, indent=2)
    except httpx.HTTPStatusError as e:
        if e.response.status_code == 404:
            return f"Error: User #{user_id} not found"
        return f"Error: HTTP {e.response.status_code} - {e.response.text}"
    except Exception as e:
        return f"Error: {str(e)}"

@mcp.tool()
async def list_users() -> str:
    """
    Redmineからユーザー一覧を取得します。
    
    Returns:
        ユーザー一覧のJSON文字列
    """
    try:
        result = await redmine_client.get_users()
        return json.dumps(result, ensure_ascii=False, indent=2)
    except Exception as e:
        return f"Error: {str(e)}"
```

### 4. Main Entry Point

**責務**: サーバーの初期化と起動

```python
import asyncio
import logging

async def main():
    """メインエントリポイント"""
    # ロギング設定
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )
    logger = logging.getLogger(__name__)
    
    try:
        # 設定読み込み
        config = RedmineConfig.from_env()
        logger.info(f"Loaded configuration for Redmine: {config.url}")
        
        if not config.verify_ssl:
            logger.warning("SSL verification is disabled - this is insecure!")
        
        # グローバルクライアント初期化
        global redmine_client
        redmine_client = RedmineClient(config)
        
        # MCPサーバー起動
        logger.info("Starting Redmine MCP Server...")
        await mcp.run()
        
    except KeyError as e:
        logger.error(f"Missing required environment variable: {e}")
        raise
    except Exception as e:
        logger.error(f"Failed to start server: {e}")
        raise

if __name__ == "__main__":
    asyncio.run(main())
```

## Data Models

### Redmine API レスポンス構造

Redmineから返されるデータ構造（参考）：

```python
# Issue
{
    "issue": {
        "id": 123,
        "project": {"id": 1, "name": "Project Name"},
        "tracker": {"id": 1, "name": "Bug"},
        "status": {"id": 1, "name": "New"},
        "priority": {"id": 2, "name": "Normal"},
        "author": {"id": 1, "name": "John Doe"},
        "assigned_to": {"id": 2, "name": "Jane Smith"},
        "subject": "Issue subject",
        "description": "Issue description",
        "created_on": "2024-01-01T00:00:00Z",
        "updated_on": "2024-01-02T00:00:00Z",
        "journals": [...],
        "attachments": [...]
    }
}

# Issues List
{
    "issues": [...],
    "total_count": 100,
    "offset": 0,
    "limit": 25
}

# Project
{
    "project": {
        "id": 1,
        "name": "Project Name",
        "identifier": "project-slug",
        "description": "Project description",
        "status": 1,
        "created_on": "2024-01-01T00:00:00Z"
    }
}

# User
{
    "user": {
        "id": 1,
        "login": "jdoe",
        "firstname": "John",
        "lastname": "Doe",
        "mail": "jdoe@example.com",
        "created_on": "2024-01-01T00:00:00Z"
    }
}
```

## Correctness Properties

*プロパティとは、システムのすべての有効な実行において真であるべき特性や動作のことです。これは人間が読める仕様と機械で検証可能な正確性保証の橋渡しとなります。*


### Property 1: Configuration validation rejects invalid inputs

*For any* configuration attempt with missing required fields (URL or API key), the configuration loader should raise a validation error before the server starts.

**Validates: Requirements 1.3**

### Property 2: URL format validation

*For any* string provided as a Redmine URL, if it is not a valid HTTP/HTTPS URL format, the configuration validation should reject it with a descriptive error.

**Validates: Requirements 1.4**

### Property 3: API key header presence

*For any* HTTP request made by the API client, the request headers should include the X-Redmine-API-Key header with the configured API key value.

**Validates: Requirements 2.1**

### Property 4: Filter parameters are passed to API

*For any* filter parameters (project_id, status_id, limit, offset) provided to list_issues, those parameters should be included in the API request query string.

**Validates: Requirements 3.3, 3.4, 3.7**

### Property 5: Response data structure completeness

*For any* successful API response, the returned data should contain all required fields as specified by the Redmine API (e.g., issues should have id, subject, status; projects should have id, name, identifier).

**Validates: Requirements 3.5, 4.3, 5.3, 6.2**

### Property 6: Error responses include descriptive messages

*For any* HTTP error status returned by Redmine (4xx, 5xx), the tool should return an error message that includes the status code and a human-readable description.

**Validates: Requirements 3.6, 7.1, 7.2**

### Property 7: Concurrent requests complete successfully

*For any* set of concurrent tool invocations, all requests should complete without blocking each other, and each should return a valid response or error.

**Validates: Requirements 8.2, 8.3**

### Property 8: Input validation prevents invalid API calls

*For any* invalid input parameter (e.g., negative issue_id, invalid type), the tool should return a validation error without making an API request to Redmine.

**Validates: Requirements 9.1, 9.2**

### Property 9: JSON serialization round-trip

*For any* API response from Redmine, the tool's output should be valid JSON that can be parsed back into a data structure.

**Validates: Requirements 9.3**

### Property 10: Graceful handling of missing fields

*For any* API response with missing or null optional fields, the tool should handle it without raising exceptions and return the available data.

**Validates: Requirements 9.4**

### Property 11: Tool schemas are available

*For any* registered tool in the MCP server, the tool should have an associated schema that includes parameter names, types, and descriptions.

**Validates: Requirements 10.2**

### Property 12: Error logging occurs for all failures

*For any* error condition (network error, HTTP error, validation error), the server should create a log entry with sufficient context for debugging.

**Validates: Requirements 7.5**

## Error Handling

### Error Categories

1. **Configuration Errors**
   - Missing environment variables → Raise exception with clear message
   - Invalid URL format → Raise validation error
   - Invalid API key format → Raise validation error

2. **Network Errors**
   - Connection timeout → Return "Connection timeout" error
   - Connection refused → Return "Cannot connect to Redmine" error
   - DNS resolution failure → Return "Cannot resolve Redmine hostname" error

3. **HTTP Errors**
   - 401 Unauthorized → Return "Authentication failed - check API key"
   - 403 Forbidden → Return "Permission denied"
   - 404 Not Found → Return "Resource not found"
   - 422 Unprocessable Entity → Return "Invalid request parameters"
   - 429 Too Many Requests → Return "Rate limit exceeded - retry after X seconds"
   - 500+ Server Error → Return "Redmine server error"

4. **Data Errors**
   - JSON parsing failure → Return "Invalid response format from Redmine"
   - Missing required fields → Log warning, return available data
   - Type mismatch → Return validation error

### Error Response Format

すべてのツールは、エラー時に以下の形式で文字列を返します：

```
Error: <error_type> - <detailed_message>
```

例：
- `Error: HTTP 404 - Issue #999 not found`
- `Error: Connection timeout - Could not reach Redmine server`
- `Error: Validation failed - issue_id must be a positive integer`

### Logging Strategy

```python
# エラーレベル
logger.error()  # API errors, network errors
logger.warning()  # Missing optional fields, SSL disabled
logger.info()  # Successful operations, startup
logger.debug()  # Request/response details
```

## Testing Strategy

### Testing Approach

このプロジェクトでは、ユニットテストとプロパティベーステストの両方を使用します：

- **ユニットテスト**: 特定の例、エッジケース、エラー条件を検証
- **プロパティベーステスト**: すべての入力にわたる普遍的なプロパティを検証

両方のテストタイプは補完的であり、包括的なカバレッジに必要です。

### Testing Framework

- **pytest**: テストランナーとフィクスチャ管理
- **Hypothesis**: プロパティベーステスト（Python用）
- **pytest-asyncio**: 非同期テストのサポート
- **respx**: httpxのモッキング

### Property-Based Testing Configuration

- 各プロパティテストは最低100回の反復を実行
- 各テストは設計書のプロパティ番号を参照するタグを含む
- タグ形式: `# Feature: redmine-mcp-server, Property N: <property_text>`

### Test Structure

```
tests/
├── unit/
│   ├── test_config.py          # 設定読み込みとバリデーション
│   ├── test_client.py          # API クライアント
│   ├── test_tools.py           # MCP ツール
│   └── test_error_handling.py  # エラーハンドリング
├── property/
│   ├── test_properties.py      # プロパティベーステスト
│   └── strategies.py           # Hypothesis ストラテジー
└── conftest.py                 # 共有フィクスチャ
```

### Unit Test Examples

```python
# tests/unit/test_config.py
def test_config_from_env_success(monkeypatch):
    """環境変数から正常に設定を読み込む"""
    monkeypatch.setenv("REDMINE_URL", "https://redmine.example.com")
    monkeypatch.setenv("REDMINE_API_KEY", "a" * 40)
    
    config = RedmineConfig.from_env()
    
    assert str(config.url) == "https://redmine.example.com/"
    assert config.api_key == "a" * 40
    assert config.verify_ssl is True

def test_config_missing_url_raises_error(monkeypatch):
    """URL が欠けている場合はエラー"""
    monkeypatch.delenv("REDMINE_URL", raising=False)
    monkeypatch.setenv("REDMINE_API_KEY", "a" * 40)
    
    with pytest.raises(KeyError):
        RedmineConfig.from_env()
```

### Property-Based Test Examples

```python
# tests/property/test_properties.py
from hypothesis import given, strategies as st
import pytest

# Feature: redmine-mcp-server, Property 1: Configuration validation rejects invalid inputs
@given(
    url=st.one_of(st.none(), st.just("")),
    api_key=st.one_of(st.none(), st.just(""))
)
@pytest.mark.asyncio
async def test_property_config_validation(url, api_key):
    """無効な設定は拒否される"""
    with pytest.raises((KeyError, ValidationError)):
        RedmineConfig(url=url, api_key=api_key)

# Feature: redmine-mcp-server, Property 4: Filter parameters are passed to API
@given(
    project_id=st.one_of(st.none(), st.integers(min_value=1, max_value=1000)),
    status_id=st.one_of(st.none(), st.sampled_from(["open", "closed", "*"])),
    limit=st.integers(min_value=1, max_value=100),
    offset=st.integers(min_value=0, max_value=1000)
)
@pytest.mark.asyncio
async def test_property_filter_parameters(project_id, status_id, limit, offset, mock_client):
    """フィルタパラメータは正しくAPIに渡される"""
    # モッククライアントでリクエストをキャプチャ
    await mock_client.get_issues(
        project_id=project_id,
        status_id=status_id,
        limit=limit,
        offset=offset
    )
    
    # リクエストパラメータを検証
    captured_params = mock_client.last_request_params
    assert captured_params["limit"] == limit
    assert captured_params["offset"] == offset
    if project_id:
        assert captured_params["project_id"] == project_id
    if status_id:
        assert captured_params["status_id"] == status_id
```

### Mocking Strategy

テストでは、実際のRedmineサーバーへの接続を避け、`respx`を使用してHTTPレスポンスをモックします：

```python
# tests/conftest.py
import respx
import pytest

@pytest.fixture
def mock_redmine():
    """Redmine API のモック"""
    with respx.mock:
        # 成功レスポンス
        respx.get("https://redmine.example.com/issues.json").mock(
            return_value=httpx.Response(
                200,
                json={
                    "issues": [
                        {"id": 1, "subject": "Test issue"}
                    ],
                    "total_count": 1
                }
            )
        )
        
        # エラーレスポンス
        respx.get("https://redmine.example.com/issues/999.json").mock(
            return_value=httpx.Response(404, json={"error": "Not found"})
        )
        
        yield
```

### Edge Cases to Test

1. **空のレスポンス**: Redmineが空のissues配列を返す
2. **大量データ**: 1000件以上のissuesを返す（ページネーション）
3. **特殊文字**: 日本語、絵文字を含むsubject/description
4. **null値**: オプションフィールドがnullの場合
5. **ネットワークタイムアウト**: 接続タイムアウト
6. **不正なJSON**: Redmineが不正なJSONを返す
7. **認証エラー**: 401/403レスポンス
8. **レート制限**: 429レスポンス

### Test Execution

```bash
# すべてのテストを実行
pytest

# プロパティテストのみ
pytest tests/property/

# カバレッジ付き
pytest --cov=redmine_mcp_server --cov-report=html

# 詳細出力
pytest -v
```

## Deployment and Usage

### Installation

```bash
# プロジェクトのクローン
git clone <repository-url>
cd redmine-mcp-server

# 仮想環境の作成
uv venv
source .venv/bin/activate  # Mac/Linux

# 依存関係のインストール
uv pip install -e ".[dev]"
```

### Configuration

`.env`ファイルを作成：

```bash
REDMINE_URL=https://your-redmine.example.com
REDMINE_API_KEY=your_api_key_here
REDMINE_VERIFY_SSL=true
REDMINE_TIMEOUT=30
```

### Running the Server

```bash
# 開発モード
uv run python -m redmine_mcp_server

# または
python -m redmine_mcp_server
```

### MCP Client Configuration

Kiro/Claudeの設定ファイル（`~/.kiro/settings/mcp.json`）に追加：

```json
{
  "mcpServers": {
    "redmine": {
      "command": "uv",
      "args": [
        "--directory",
        "/absolute/path/to/redmine-mcp-server",
        "run",
        "python",
        "-m",
        "redmine_mcp_server"
      ],
      "env": {
        "REDMINE_URL": "https://your-redmine.example.com",
        "REDMINE_API_KEY": "your_api_key_here"
      }
    }
  }
}
```

### Project Structure

```
redmine-mcp-server/
├── src/
│   └── redmine_mcp_server/
│       ├── __init__.py
│       ├── __main__.py      # エントリポイント
│       ├── config.py        # 設定管理
│       ├── client.py        # Redmine APIクライアント
│       └── server.py        # MCPツール定義
├── tests/
│   ├── unit/
│   ├── property/
│   └── conftest.py
├── .env.example
├── pyproject.toml
├── README.md
└── .gitignore
```

### Dependencies (pyproject.toml)

```toml
[project]
name = "redmine-mcp-server"
version = "0.1.0"
description = "MCP server for Redmine API integration"
requires-python = ">=3.10"
dependencies = [
    "mcp>=0.9.0",
    "httpx>=0.27.0",
    "pydantic>=2.0.0",
    "python-dotenv>=1.0.0",
]

[project.optional-dependencies]
dev = [
    "pytest>=8.0.0",
    "pytest-asyncio>=0.23.0",
    "pytest-cov>=4.1.0",
    "hypothesis>=6.98.0",
    "respx>=0.20.0",
]

[build-system]
requires = ["hatchling"]
build-backend = "hatchling.build"
```
