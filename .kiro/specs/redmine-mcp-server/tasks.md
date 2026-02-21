# Implementation Plan: Redmine MCP Server

## Overview

このプランでは、FastMCPを使用したRedmine MCP Serverを段階的に実装します。まず基本的なプロジェクト構造と設定管理を構築し、次にRedmine APIクライアントを実装、その後MCPツールを追加していきます。各ステップで必要なテストを実装し、最後に統合とドキュメントを完成させます。

## Tasks

- [x] 1. プロジェクト構造とセットアップ
  - プロジェクトディレクトリ構造を作成（src/redmine_mcp_server/, tests/）
  - pyproject.tomlを作成し、依存関係を定義（mcp, httpx, pydantic, python-dotenv）
  - .env.exampleファイルを作成
  - .gitignoreを作成
  - README.mdに基本的な使用方法を記載
  - _Requirements: 1.1, 1.2_

- [x] 2. 設定管理モジュールの実装
  - [x] 2.1 RedmineConfig クラスを実装
    - Pydanticモデルとして定義（url, api_key, verify_ssl, timeout）
    - from_env() クラスメソッドで環境変数から読み込み
    - URL形式のバリデーション
    - _Requirements: 1.1, 1.2, 1.3, 1.4_
  
  - [x] 2.2 設定バリデーションのプロパティテストを実装
    - **Property 1: Configuration validation rejects invalid inputs**
    - **Validates: Requirements 1.3**
  
  - [x] 2.3 URL形式バリデーションのプロパティテストを実装
    - **Property 2: URL format validation**
    - **Validates: Requirements 1.4**
  
  - [x] 2.4 設定読み込みのユニットテストを実装
    - 正常な環境変数からの読み込み
    - 必須フィールド欠落時のエラー
    - SSL警告のログ出力確認
    - _Requirements: 1.1, 1.3, 1.5_

- [x] 3. Redmine API クライアントの実装
  - [x] 3.1 RedmineClient クラスの基本構造を実装
    - __init__メソッドでconfigを受け取り、base_urlとheadersを設定
    - _request() 共通メソッドを実装（httpx.AsyncClientを使用）
    - エラーハンドリング（HTTPStatusError, NetworkError）
    - _Requirements: 2.1, 2.2, 2.3, 7.1, 7.2_
  
  - [x] 3.2 API keyヘッダー存在のプロパティテストを実装
    - **Property 3: API key header presence**
    - **Validates: Requirements 2.1**
  
  - [x] 3.3 エラーレスポンスのプロパティテストを実装
    - **Property 6: Error responses include descriptive messages**
    - **Validates: Requirements 3.6, 7.1, 7.2**
  
  - [x] 3.4 Issues API メソッドを実装
    - get_issues() メソッド（project_id, status_id, limit, offset パラメータ）
    - get_issue() メソッド（issue_id パラメータ、journals/attachments含む）
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.7, 4.1, 4.2, 4.3_
  
  - [x] 3.5 Projects API メソッドを実装
    - get_projects() メソッド
    - _Requirements: 5.1, 5.2_
  
  - [x] 3.6 Users API メソッドを実装
    - get_user() メソッド（user_id パラメータ）
    - get_users() メソッド
    - _Requirements: 6.1, 6.2, 6.4, 6.5_
  
  - [x] 3.7 フィルタパラメータのプロパティテストを実装
    - **Property 4: Filter parameters are passed to API**
    - **Validates: Requirements 3.3, 3.4, 3.7**
  
  - [x] 3.8 API クライアントのユニットテストを実装
    - respxを使用したモックレスポンス
    - 認証エラー（401）のハンドリング
    - 404/403エラーのハンドリング
    - ネットワークエラーのハンドリング
    - _Requirements: 2.2, 4.4, 4.5, 6.3, 7.1, 7.2_

- [x] 4. Checkpoint - 基本機能の確認
  - すべてのテストが通ることを確認
  - 設定とAPIクライアントが正しく動作することを確認
  - 質問があればユーザーに確認

- [x] 5. MCP ツールの実装
  - [x] 5.1 FastMCP サーバーインスタンスを作成
    - server.py に FastMCP("redmine") インスタンスを作成
    - グローバル redmine_client 変数を定義
    - _Requirements: 10.1, 10.2_
  
  - [x] 5.2 list_issues ツールを実装
    - @mcp.tool() デコレータで定義
    - パラメータ: project_id, status_id, limit, offset
    - RedmineClient.get_issues() を呼び出し
    - JSON文字列として結果を返す
    - エラーハンドリング
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_
  
  - [x] 5.3 get_issue ツールを実装
    - @mcp.tool() デコレータで定義
    - パラメータ: issue_id
    - RedmineClient.get_issue() を呼び出し
    - 404/403エラーの特別処理
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_
  
  - [x] 5.4 list_projects ツールを実装
    - @mcp.tool() デコレータで定義
    - RedmineClient.get_projects() を呼び出し
    - _Requirements: 5.1, 5.2, 5.3_
  
  - [x] 5.5 get_user と list_users ツールを実装
    - @mcp.tool() デコレータで定義
    - RedmineClient のメソッドを呼び出し
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_
  
  - [x] 5.6 レスポンスデータ構造のプロパティテストを実装
    - **Property 5: Response data structure completeness**
    - **Validates: Requirements 3.5, 4.3, 5.3, 6.2**
  
  - [x] 5.7 JSON シリアライゼーションのプロパティテストを実装
    - **Property 9: JSON serialization round-trip**
    - **Validates: Requirements 9.3**
  
  - [x] 5.8 ツールスキーマのプロパティテストを実装
    - **Property 11: Tool schemas are available**
    - **Validates: Requirements 10.2**
  
  - [x] 5.9 MCP ツールのユニットテストを実装
    - 各ツールの正常系テスト
    - エラーケースのテスト
    - モックを使用したRedmineClientのテスト
    - _Requirements: 3.1, 3.2, 4.1, 5.1, 6.1, 6.4_

- [x] 6. 入力バリデーションとエラーハンドリングの強化
  - [x] 6.1 入力パラメータのバリデーションを追加
    - issue_id は正の整数
    - user_id は正の整数
    - limit は 1-100 の範囲
    - offset は非負整数
    - _Requirements: 9.1, 9.2_
  
  - [x] 6.2 入力バリデーションのプロパティテストを実装
    - **Property 8: Input validation prevents invalid API calls**
    - **Validates: Requirements 9.1, 9.2**
  
  - [x] 6.3 欠損フィールドの処理を実装
    - オプションフィールドがnullの場合の処理
    - _Requirements: 9.4_
  
  - [x] 6.4 欠損フィールド処理のプロパティテストを実装
    - **Property 10: Graceful handling of missing fields**
    - **Validates: Requirements 9.4**

- [x] 7. ロギングの実装
  - [x] 7.1 ロギング設定を追加
    - main() 関数でlogging.basicConfig()を設定
    - 各モジュールでloggerを取得
    - _Requirements: 7.5_
  
  - [x] 7.2 エラーログを追加
    - API エラー時のログ
    - ネットワークエラー時のログ
    - バリデーションエラー時のログ
    - SSL警告のログ
    - _Requirements: 1.5, 7.5_
  
  - [x] 7.3 エラーロギングのプロパティテストを実装
    - **Property 12: Error logging occurs for all failures**
    - **Validates: Requirements 7.5**

- [x] 8. メインエントリポイントの実装
  - [x] 8.1 __main__.py を作成
    - main() 関数を実装
    - RedmineConfig.from_env() で設定読み込み
    - RedmineClient インスタンス作成
    - mcp.run() でサーバー起動
    - エラーハンドリング
    - _Requirements: 1.1, 1.3, 1.5_
  
  - [x] 8.2 並行処理のプロパティテストを実装
    - **Property 7: Concurrent requests complete successfully**
    - **Validates: Requirements 8.2, 8.3**
  
  - [x] 8.3 統合テストを実装
    - サーバー起動テスト
    - 複数ツールの連続呼び出し
    - エッジケース（空レスポンス、大量データ、特殊文字）
    - _Requirements: 8.1, 8.2, 8.3_

- [x] 9. Checkpoint - 完全な機能テスト
  - すべてのテストが通ることを確認
  - 実際のRedmineインスタンスでの動作確認（手動）
  - 質問があればユーザーに確認

- [x] 10. ドキュメントとパッケージング
  - [x] 10.1 README.md を完成させる
    - インストール手順
    - 設定方法
    - MCP クライアント設定例
    - 使用可能なツール一覧
    - トラブルシューティング
  
  - [x] 10.2 .env.example を完成させる
    - すべての設定項目を記載
    - コメントで説明を追加
  
  - [x] 10.3 pyproject.toml を最終確認
    - メタデータ（name, version, description）
    - 依存関係の確認
    - エントリポイントの設定（オプション）

- [x] 11. 最終チェックポイント
  - すべてのテストが通ることを確認
  - コードカバレッジを確認（pytest --cov）
  - ドキュメントの完全性を確認
  - ユーザーに最終確認

## Notes

- 各タスクは特定の要件を参照しており、トレーサビリティを確保しています
- チェックポイントで段階的な検証を行い、問題を早期に発見します
- プロパティテストは普遍的な正確性プロパティを検証します
- ユニットテストは特定の例とエッジケースを検証します
