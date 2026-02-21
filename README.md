# Redmine MCP Server

Redmine API統合のためのMCP (Model Context Protocol) サーバー。このサーバーにより、ClaudeなどのAIエージェントがRedmineインスタンスと対話し、プロジェクト情報、チケット、ユーザーデータを取得できます。

## 機能

- 🎫 **チケット管理**: チケット一覧の取得と詳細情報の取得
- 📁 **プロジェクトアクセス**: プロジェクトとその詳細の閲覧
- 👥 **ユーザー情報**: ユーザー詳細と一覧の照会
- 🔒 **安全な認証**: APIキーベースの認証
- ⚡ **非同期処理**: パフォーマンス向上のためのノンブロッキングAPI呼び出し
- ✅ **型安全性**: データ整合性のための完全なPydanticバリデーション

## 前提条件

- Python 3.10以上
- REST APIが有効化されたRedmineインスタンス
- Redmine APIアクセスキー

## インストール

1. リポジトリをクローン：
```bash
git clone <repository-url>
cd redmine-mcp-server
```

2. 仮想環境を作成して依存関係をインストール：
```bash
# uv を使用（推奨）
uv venv
source .venv/bin/activate  # Mac/Linuxの場合
uv pip install -e ".[dev]"

# または pip を使用
python -m venv .venv
source .venv/bin/activate  # Mac/Linuxの場合
pip install -e ".[dev]"
```

## 設定

1. サンプル環境ファイルをコピー：
```bash
cp .env.example .env
```

2. `.env` を編集してRedmine接続を設定：
```bash
REDMINE_URL=https://your-redmine.example.com
REDMINE_API_KEY=your_40_character_api_key_here
REDMINE_VERIFY_SSL=true
REDMINE_TIMEOUT=30
```

### Redmine APIキーの取得方法

1. Redmineインスタンスにログイン
2. 「個人設定」に移動（右上）
3. 右サイドバーの「APIアクセスキー」をクリック
4. 「表示」をクリックしてAPIキーを表示
5. 40文字のキーを `.env` ファイルにコピー

## 使用方法

### サーバーの起動

サーバーはstdioトランスポートを使用するMCPサーバーとして動作します。つまり、標準入出力を介して通信します。MCPクライアント（Claude DesktopやKiroなど）によって起動されるように設計されています。

テスト目的で直接実行することもできます：

```bash
# uv を使用（推奨）
PYTHONPATH=src uv run python -m redmine_mcp_server

# または仮想環境を有効化して実行
source .venv/bin/activate
PYTHONPATH=src python -m redmine_mcp_server
```

**注意**: サーバーは標準入力でMCPプロトコルメッセージを待機します。対話的なテストには、MCPクライアントを使用してください。

### MCPクライアント設定

MCPクライアント設定にサーバーを追加します。正確な場所はクライアントによって異なります：

#### Kiro設定

`~/.kiro/settings/mcp.json` またはワークスペースの `.kiro/settings/mcp.json` を編集：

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
        "PYTHONPATH": "src",
        "REDMINE_URL": "https://your-redmine.example.com",
        "REDMINE_API_KEY": "your_api_key_here"
      }
    }
  }
}
```

#### Claude Desktop設定

`~/Library/Application Support/Claude/claude_desktop_config.json` を編集（macOS）：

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
        "PYTHONPATH": "src",
        "REDMINE_URL": "https://your-redmine.example.com",
        "REDMINE_API_KEY": "your_api_key_here"
      }
    }
  }
}
```

**重要**: `/absolute/path/to/redmine-mcp-server` を実際のインストールパスに置き換えてください。

## 利用可能なツール

サーバーは以下のMCPツールを提供します：

### `list_issues`
Redmineからチケット一覧を取得します。

**パラメータ:**
- `project_id` (オプション): プロジェクトIDでフィルタ
- `status_id` (オプション): ステータスでフィルタ ('open', 'closed', '*')
- `limit` (オプション): 返すチケット数（デフォルト: 25）
- `offset` (オプション): ページネーションオフセット（デフォルト: 0）

### `get_issue`
特定のチケットの詳細情報を取得します。

**パラメータ:**
- `issue_id` (必須): 取得するチケットID

### `list_projects`
アクセス可能なすべてのプロジェクトを取得します。

### `get_user`
特定のユーザーの情報を取得します。

**パラメータ:**
- `user_id` (必須): 取得するユーザーID

### `list_users`
アクセス可能なすべてのユーザーを取得します。

## 開発

### テストの実行

```bash
# すべてのテストを実行
PYTHONPATH=src pytest

# カバレッジ付きで実行
PYTHONPATH=src pytest --cov=src --cov-report=html

# ユニットテストのみ実行
PYTHONPATH=src pytest tests/unit/

# プロパティベーステストのみ実行
PYTHONPATH=src pytest tests/property/

# 詳細出力
PYTHONPATH=src pytest -v
```

### コード品質

プロジェクトで使用しているツール：
- **pytest** ユニットテスト用
- **Hypothesis** プロパティベーステスト用（プロパティごとに100以上の例）
- **Pydantic** データバリデーション用
- **型ヒント** コードベース全体

現在のテストカバレッジ: 約63%（98テスト合格）

### プロジェクト構造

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
│   ├── unit/               # ユニットテスト
│   ├── property/           # プロパティベーステスト
│   └── conftest.py         # 共有フィクスチャ
├── .env.example
├── pyproject.toml
└── README.md
```

## トラブルシューティング

### モジュールが見つからないエラー

`ModuleNotFoundError: No module named 'redmine_mcp_server'` が発生した場合：

1. サーバー実行時に `PYTHONPATH=src` が設定されていることを確認
2. または開発モードでパッケージをインストール：
   ```bash
   uv pip install -e .
   ```

### SSL証明書エラー

自己署名証明書でSSL証明書エラーが発生した場合：

1. **開発環境のみ**、SSL検証を無効化できます：
   ```bash
   REDMINE_VERIFY_SSL=false
   ```
   ⚠️ **警告**: これは安全ではなく、開発環境でのみ使用してください！

2. **より良い解決策**: RedmineのCA証明書をシステムの信頼ストアに追加してください。

### 認証エラー

401 Unauthorizedエラーが発生した場合：

1. APIキーが正しいことを確認（40文字）
2. RedmineでREST APIが有効化されていることを確認（管理 → 設定 → API）
3. ユーザーアカウントでAPIアクセスが有効化されていることを確認
4. curlでRedmine APIに直接アクセスしてみる：
   ```bash
   curl -H "X-Redmine-API-Key: your_key" https://your-redmine.example.com/issues.json
   ```

### 接続タイムアウト

リクエストがタイムアウトする場合：

1. `.env` でタイムアウト値を増やす：
   ```bash
   REDMINE_TIMEOUT=60
   ```
2. Redmineサーバーへのネットワーク接続を確認
3. Redmine URLが正しくアクセス可能であることを確認

### 権限拒否エラー

403 Forbiddenエラーが発生した場合：

1. ユーザーが要求されたリソースへのアクセス権限を持っていることを確認
2. Redmineのプロジェクト可視性設定を確認
3. APIキーが適切なロールを持つユーザーのものであることを確認

### MCPクライアントがサーバーを検出しない

MCPクライアントがサーバーを認識しない場合：

1. MCP設定の絶対パスが正しいことを確認
2. `uv` がインストールされ、PATHに含まれていることを確認
3. 設定変更後にMCPクライアントを再起動
4. MCPクライアントのログでエラーメッセージを確認

## ライセンス

MIT

## コントリビューション

コントリビューションを歓迎します！お気軽にPull Requestを送信してください。
