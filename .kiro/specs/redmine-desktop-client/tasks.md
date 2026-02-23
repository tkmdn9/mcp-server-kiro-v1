# Implementation Plan: Redmine Desktop Client

## Overview

このプランは、Tauri + Hono + MCPを使用したRedmineデスクトップクライアントの実装タスクです。TypeScriptをメイン言語とし、TauriバックエンドにはRustを使用します。各タスクは段階的に構築され、最終的に完全に統合されたアプリケーションとなります。

## Tasks

- [x] 1. プロジェクト構造とセットアップ
  - Tauriプロジェクトの初期化（`npm create tauri-app`）
  - 必要な依存関係のインストール（Hono, fast-check, vitest, winston等）
  - TypeScript設定ファイルの作成
  - ディレクトリ構造の作成（src/hono, src/mcp, src/ui, src-tauri）
  - _Requirements: 1.1, 9.1_

- [x] 2. Tauriバックエンド基盤（Rust）
  - [x] 2.1 設定ファイル管理のTauriコマンド実装
    - `load_config`, `save_config`コマンドの実装
    - プラットフォーム固有のアプリデータディレクトリ取得
    - _Requirements: 2.3, 2.4, 8.1, 9.2_
  
  - [ ]* 2.2 設定ファイル管理のプロパティテスト
    - **Property 2: Configuration Persistence Round-Trip**
    - **Validates: Requirements 2.3, 2.4, 8.1**
  
  - [x] 2.3 暗号化機能の実装
    - プラットフォームkeychainを使用した暗号化/復号化
    - `encrypt_sensitive_data`, `decrypt_sensitive_data`コマンド
    - _Requirements: 8.2_
  
  - [ ]* 2.4 暗号化機能のプロパティテスト
    - **Property 5: Sensitive Data Encryption**
    - **Validates: Requirements 8.2**
  
  - [x] 2.5 設定バックアップ機能の実装
    - 設定変更前の自動バックアップ作成
    - _Requirements: 8.5_
  
  - [ ]* 2.6 設定バックアップのプロパティテスト
    - **Property 6: Configuration Backup Creation**
    - **Validates: Requirements 8.5**

- [x] 3. Honoサーバー基盤
  - [x] 3.1 Honoサーバーの基本セットアップ
    - Honoアプリケーションの初期化
    - ミドルウェア設定（CORS, ロギング, エラーハンドリング）
    - ヘルスチェックエンドポイント（GET /health）
    - _Requirements: 1.2, 6.8_
  
  - [x] 3.2 Winstonロガーの設定
    - ログファイルの設定（error.log, combined.log）
    - ログローテーション設定
    - _Requirements: 7.5_
  
  - [ ]* 3.3 エラーハンドリングのユニットテスト
    - エラーミドルウェアのテスト
    - HTTPステータスコードマッピングのテスト
    - _Requirements: 6.8, 7.5_

- [x] 4. MCPクライアント実装
  - [x] 4.1 MCPClientクラスの基本実装
    - プロセス管理（spawn, kill）
    - stdio通信の基本構造
    - メッセージIDの管理
    - _Requirements: 3.1, 3.6_
  
  - [x] 4.2 MCP初期化シーケンスの実装
    - initializeリクエスト/レスポンスの処理
    - capabilitiesの保存
    - _Requirements: 3.2, 3.3_
  
  - [ ]* 4.3 MCP接続のプロパティテスト
    - **Property 7: MCP Connection Establishment**
    - **Validates: Requirements 3.1, 3.2, 3.3**
  
  - [x] 4.4 MCPツール呼び出し機能の実装
    - `callTool`メソッドの実装
    - JSON-RPCメッセージのシリアライズ/デシリアライズ
    - タイムアウトとリトライロジック
    - _Requirements: 4.1_
  
  - [ ]* 4.5 MCPツール呼び出しのプロパティテスト
    - **Property 10: MCP Tool Invocation**
    - **Validates: Requirements 4.1**
  
  - [x] 4.6 MCP接続状態管理の実装
    - 複数サーバーの独立した接続状態管理
    - 接続/切断のライフサイクル管理
    - _Requirements: 3.5, 3.6_
  
  - [ ]* 4.7 MCP接続状態のプロパティテスト
    - **Property 8: MCP Connection State Independence**
    - **Property 9: MCP Process Cleanup**
    - **Validates: Requirements 3.5, 3.6**

- [x] 5. Checkpoint - MCPクライアントの動作確認
  - すべてのテストが通ることを確認
  - 質問があればユーザーに確認

- [x] 6. Hono APIエンドポイント - サーバー設定管理
  - [x] 6.1 サーバー設定CRUD APIの実装
    - GET /api/servers - 設定一覧取得
    - POST /api/servers - 設定追加
    - PUT /api/servers/:id - 設定更新
    - DELETE /api/servers/:id - 設定削除
    - _Requirements: 2.1, 2.2, 2.5, 2.6, 6.1, 6.2, 6.3, 6.4_
  
  - [ ]* 6.2 設定CRUD APIのプロパティテスト
    - **Property 1: Configuration Validation**
    - **Property 3: Configuration Update Persistence**
    - **Property 4: Configuration Deletion**
    - **Property 16: API CRUD Operations**
    - **Validates: Requirements 2.2, 2.5, 2.6, 2.7, 6.1, 6.2, 6.3, 6.4, 7.4, 8.3**
  
  - [x] 6.3 設定データ検証ロジックの実装
    - 必須フィールドの検証
    - フィールド形式の検証
    - _Requirements: 2.2, 7.4, 8.3_
  
  - [ ]* 6.4 設定検証のユニットテスト
    - 空の名前の拒否
    - 空のコマンドの拒否
    - 有効な設定の受け入れ
    - _Requirements: 2.2, 7.4_

- [x] 7. Hono APIエンドポイント - MCP接続管理
  - [x] 7.1 MCP接続APIの実装
    - POST /api/mcp/connect/:id - サーバー接続
    - POST /api/mcp/disconnect/:id - サーバー切断
    - GET /api/mcp/status/:id - 接続状態取得
    - GET /api/mcp/capabilities/:id - サーバー機能取得
    - _Requirements: 3.1, 3.2, 3.3, 3.6, 6.5_
  
  - [ ]* 7.2 MCP接続APIのプロパティテスト
    - **Property 17: API Connection Endpoint**
    - **Validates: Requirements 6.5**
  
  - [x] 7.3 MCP接続エラーハンドリングの実装
    - 接続失敗時のエラーレスポンス
    - タイムアウト処理
    - プロセス起動失敗の処理
    - _Requirements: 7.1, 7.3_
  
  - [ ]* 7.4 MCP接続エラーハンドリングのユニットテスト
    - 接続失敗シナリオ
    - タイムアウトシナリオ
    - プロセス起動失敗シナリオ
    - _Requirements: 7.1, 7.3_

- [x] 8. Hono APIエンドポイント - Redmineデータアクセス
  - [x] 8.1 チケット取得APIの実装
    - GET /api/tickets - チケット一覧取得（クエリパラメータ: server_id, project_id, status_id, limit, offset）
    - GET /api/tickets/:id - チケット詳細取得
    - MCPレスポンスのパースとJSON変換
    - _Requirements: 4.1, 4.2, 6.6, 6.7_
  
  - [ ]* 8.2 チケット取得APIのプロパティテスト
    - **Property 11: MCP Response Parsing**
    - **Property 18: API Ticket Retrieval**
    - **Validates: Requirements 4.2, 6.6, 6.7**
  
  - [x] 8.3 Redmineエラーハンドリングの実装
    - 認証エラーの処理
    - 権限エラーの処理
    - リソース不存在エラーの処理
    - 接続エラーの処理
    - _Requirements: 7.1, 7.2_
  
  - [ ]* 8.4 Redmineエラーハンドリングのユニットテスト
    - 認証失敗シナリオ
    - 権限不足シナリオ
    - リソース不存在シナリオ
    - _Requirements: 7.1, 7.2_
  
  - [x] 8.5 その他のRedmine APIエンドポイント実装
    - GET /api/projects - プロジェクト一覧取得
    - GET /api/users - ユーザー一覧取得
    - GET /api/users/:id - ユーザー詳細取得
    - _Requirements: 6.6_

- [x] 9. Checkpoint - Hono APIの動作確認
  - すべてのAPIエンドポイントが正しく動作することを確認
  - 質問があればユーザーに確認

- [x] 10. フロントエンドUI基盤（React）
  - [x] 10.1 Reactプロジェクトのセットアップ
    - Reactコンポーネント構造の作成
    - ルーティング設定（React Router）
    - 状態管理の設定（Context API / Zustand）
    - _Requirements: 1.3_
  
  - [x] 10.2 API通信レイヤーの実装
    - Hono APIとの通信用ヘルパー関数
    - エラーハンドリング
    - ローディング状態管理
    - _Requirements: 10.2_
  
  - [x] 10.3 共通UIコンポーネントの実装
    - LoadingSpinner
    - ErrorMessage
    - Button, Input, Select等の基本コンポーネント
    - _Requirements: 1.3_

- [x] 11. サーバー設定管理UI
  - [x] 11.1 サーバー設定一覧画面の実装
    - サーバー設定リストの表示
    - 追加/編集/削除ボタン
    - 接続ボタン
    - _Requirements: 2.1_
  
  - [x] 11.2 サーバー設定追加/編集フォームの実装
    - フォーム入力フィールド（名前、コマンド、引数、環境変数）
    - クライアント側バリデーション
    - 保存/キャンセルボタン
    - _Requirements: 2.2, 2.5_
  
  - [x] 11.3 サーバー設定削除確認ダイアログの実装
    - 削除確認モーダル
    - 削除実行
    - _Requirements: 2.6, 2.7_
  
  - [ ]* 11.4 サーバー設定UIのユニットテスト
    - フォーム入力のテスト
    - バリデーションのテスト
    - 削除確認のテスト
    - _Requirements: 2.2, 2.5, 2.6_

- [x] 12. チケット一覧UI
  - [x] 12.1 チケット一覧画面の基本実装
    - チケットリストの表示（ID, 件名, ステータス, 優先度）
    - サーバー選択ドロップダウン
    - _Requirements: 4.3_
  
  - [ ]* 12.2 チケット表示のプロパティテスト
    - **Property 14: Ticket Rendering Completeness**
    - **Validates: Requirements 4.3**
  
  - [x] 12.3 チケットソート機能の実装
    - ソート可能なカラムヘッダー
    - ソート方向の切り替え（昇順/降順）
    - _Requirements: 4.4_
  
  - [ ]* 12.4 チケットソートのプロパティテスト
    - **Property 12: Ticket List Sorting**
    - **Validates: Requirements 4.4**
  
  - [x] 12.5 チケットフィルター機能の実装
    - ステータスフィルター
    - 優先度フィルター
    - フィルター適用ボタン
    - _Requirements: 4.5_
  
  - [ ]* 12.6 チケットフィルターのプロパティテスト
    - **Property 13: Ticket List Filtering**
    - **Validates: Requirements 4.5**
  
  - [x] 12.7 仮想スクロールの実装
    - @tanstack/react-virtualを使用した仮想スクロール
    - 1000件以上のチケットでのパフォーマンス最適化
    - _Requirements: 10.4, 10.5_
  
  - [ ]* 12.8 仮想スクロールのプロパティテスト
    - **Property 24: Virtual Scrolling Activation**
    - **Validates: Requirements 10.5**
  
  - [x] 12.9 空状態の表示
    - チケットが0件の場合のメッセージ表示
    - _Requirements: 4.6_

- [x] 13. チケット詳細UI
  - [x] 13.1 チケット詳細画面の実装
    - チケット基本情報の表示（件名、説明、作成者、担当者、日付）
    - カスタムフィールドの表示
    - _Requirements: 5.1, 5.2_
  
  - [x] 13.2 チケットコメント表示の実装
    - コメントリストの表示
    - 時系列順のソート
    - _Requirements: 5.3_
  
  - [ ]* 13.3 コメント順序のプロパティテスト
    - **Property 15: Comment Chronological Ordering**
    - **Validates: Requirements 5.3**
  
  - [x] 13.4 チケット添付ファイル表示の実装
    - 添付ファイルリストの表示（ファイル名、サイズ）
    - _Requirements: 5.4_
  
  - [ ]* 13.5 チケット詳細UIのユニットテスト
    - 詳細情報の表示テスト
    - コメント表示のテスト
    - 添付ファイル表示のテスト
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 14. アプリケーション起動とライフサイクル
  - [x] 14.1 Tauriアプリケーション起動処理の実装
    - Honoサーバーの起動
    - 設定ファイルのロード
    - メインウィンドウの表示
    - _Requirements: 1.1, 1.2, 1.3_
  
  - [x] 14.2 起動エラーハンドリングの実装
    - Honoサーバー起動失敗時のエラー表示
    - グレースフルな終了処理
    - _Requirements: 1.4_
  
  - [x] 14.3 アプリケーション終了処理の実装
    - MCP接続のクリーンアップ
    - Honoサーバーの停止
    - _Requirements: 3.6_
  
  - [ ]* 14.4 起動処理のユニットテスト
    - 正常起動シナリオ
    - 起動失敗シナリオ
    - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 15. エラー表示とユーザーフィードバック
  - [x] 15.1 エラー通知コンポーネントの実装
    - トースト通知
    - エラーダイアログ
    - エラーメッセージの表示
    - _Requirements: 7.1, 7.2, 7.3, 7.4_
  
  - [x] 15.2 ローディングインジケーターの実装
    - API呼び出し中のローディング表示
    - プログレスバー
    - _Requirements: 10.2_
  
  - [ ]* 15.3 ローディング状態のプロパティテスト
    - **Property 23: Loading State During Async Operations**
    - **Validates: Requirements 10.2**

- [x] 16. クロスプラットフォーム対応
  - [x] 16.1 プラットフォーム固有のファイルパス処理
    - macOS, Windows, Linux対応
    - _Requirements: 9.2_
  
  - [ ]* 16.2 プラットフォーム固有パスのプロパティテスト
    - **Property 21: Platform-Specific File Paths**
    - **Validates: Requirements 9.2**
  
  - [x] 16.3 プラットフォーム固有のプロセス管理
    - プロセス起動/終了の各OS対応
    - _Requirements: 9.4_
  
  - [ ]* 16.4 プラットフォーム固有プロセス管理のプロパティテスト
    - **Property 22: Platform-Specific Process Management**
    - **Validates: Requirements 9.4**

- [x] 17. パフォーマンス最適化
  - [x] 17.1 データキャッシングの実装
    - チケットデータのメモリキャッシュ（TTL: 5分）
    - キャッシュ無効化ロジック
    - _Requirements: 10.3_
  
  - [x] 17.2 並行処理の実装
    - 複数MCPツール呼び出しの並行実行
    - Promise.allを使用した最適化
    - _Requirements: 10.3_
  
  - [ ]* 17.3 パフォーマンスのユニットテスト
    - キャッシュヒット/ミスのテスト
    - 並行処理のテスト
    - _Requirements: 10.3_

- [x] 18. 統合とワイヤリング
  - [x] 18.1 全コンポーネントの統合
    - Tauri ↔ Hono ↔ MCP ↔ UI の接続確認
    - エンドツーエンドのデータフロー確認
    - _Requirements: 1.1, 1.2, 1.3_
  
  - [x] 18.2 エラーハンドリングの統合
    - 全レイヤーでのエラー伝播確認
    - ユーザーへのエラー表示確認
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_
  
  - [ ]* 18.3 統合テスト
    - 起動 → 設定追加 → 接続 → チケット表示のフロー
    - エラーシナリオの統合テスト
    - _Requirements: 1.1, 2.2, 3.1, 4.1_

- [x] 19. 最終チェックポイント
  - すべてのテストが通ることを確認
  - 各プラットフォームでの動作確認
  - 質問があればユーザーに確認

## Notes

- `*`マークのタスクはオプションで、より早いMVPのためにスキップ可能です
- 各タスクは特定の要件を参照しており、トレーサビリティを確保しています
- チェックポイントタスクで段階的な検証を行います
- プロパティテストは設計ドキュメントのCorrectness Propertiesを検証します
- ユニットテストは特定の例とエッジケースを検証します
