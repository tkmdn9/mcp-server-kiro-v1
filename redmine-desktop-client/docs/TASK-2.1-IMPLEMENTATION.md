# Task 2.1: 設定ファイル管理のTauriコマンド実装

## 実装概要

Task 2.1では、Redmine Desktop Clientの設定ファイル管理機能をRustで実装しました。この実装により、アプリケーションはプラットフォーム固有のデータディレクトリに設定を保存・読み込みできるようになります。

## 実装内容

### 1. Rustデータ構造（src-tauri/src/lib.rs）

以下のデータ構造を実装しました：

- `ServerConfig`: MCPサーバーの設定情報
- `UserPreferences`: ユーザー設定（テーマ、言語、ポート、ログレベル）
- `AppConfig`: アプリケーション全体の設定（バージョン、サーバーリスト、ユーザー設定）

これらの構造体は、TypeScriptの型定義（`src/types.ts`）と完全に互換性があります。

### 2. Tauriコマンド

#### `load_config()`
- **機能**: 設定ファイルを読み込む
- **戻り値**: `AppConfig`
- **エラーハンドリング**: 
  - ファイルが存在しない場合はデフォルト設定を返す
  - ファイル読み込みエラーやJSON解析エラーは`Result<AppConfig, String>`で返す

#### `save_config(config: AppConfig)`
- **機能**: 設定をファイルに保存
- **引数**: `AppConfig`オブジェクト
- **動作**: JSON形式で整形して保存

#### `get_app_data_dir_path()`
- **機能**: アプリケーションデータディレクトリのパスを取得
- **戻り値**: プラットフォーム固有のパス文字列
- **プラットフォーム対応**:
  - macOS: `~/Library/Application Support/redmine-desktop-client`
  - Windows: `%APPDATA%\redmine-desktop-client`
  - Linux: `~/.local/share/redmine-desktop-client`

### 3. プラットフォーム固有の処理

`dirs` crateを使用して、各OSの標準的なデータディレクトリを取得します：

```rust
fn get_app_data_dir() -> Result<PathBuf, String> {
    let data_dir = dirs::data_dir()
        .ok_or_else(|| "Failed to get data directory".to_string())?;
    
    let app_dir = data_dir.join("redmine-desktop-client");
    
    // ディレクトリが存在しない場合は作成
    if !app_dir.exists() {
        fs::create_dir_all(&app_dir)
            .map_err(|e| format!("Failed to create app data directory: {}", e))?;
    }
    
    Ok(app_dir)
}
```

### 4. デフォルト設定

ファイルが存在しない場合、以下のデフォルト設定を返します：

```rust
AppConfig {
    version: "1.0.0",
    servers: [],
    preferences: UserPreferences {
        theme: "system",
        language: "en",
        hono_port: 3000,
        log_level: "info",
    },
}
```

## TypeScript統合

### タイプセーフなコマンド呼び出し（src/tauri-commands.ts）

```typescript
import { invoke } from '@tauri-apps/api/core';
import type { AppConfig } from './types';

export async function loadConfig(): Promise<AppConfig> {
  return await invoke<AppConfig>('load_config');
}

export async function saveConfig(config: AppConfig): Promise<void> {
  await invoke('save_config', { config });
}

export async function getAppDataDirPath(): Promise<string> {
  return await invoke<string>('get_app_data_dir_path');
}
```

## 使用例

### 設定の読み込み

```typescript
import { loadConfig } from './tauri-commands';

const config = await loadConfig();
console.log('Servers:', config.servers);
console.log('Theme:', config.preferences.theme);
```

### サーバー設定の追加

```typescript
import { loadConfig, saveConfig } from './tauri-commands';

const config = await loadConfig();

config.servers.push({
  id: crypto.randomUUID(),
  name: 'My Redmine Server',
  command: 'python',
  args: ['-m', 'redmine_mcp'],
  env: {
    REDMINE_URL: 'https://redmine.example.com',
    REDMINE_API_KEY: 'your-api-key',
  },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

await saveConfig(config);
```

### 設定の更新

```typescript
const config = await loadConfig();
config.preferences.theme = 'dark';
await saveConfig(config);
```

## 要件の充足

このタスクは以下の要件を満たしています：

- **要件 2.3**: 設定の永続化（`save_config`）
- **要件 2.4**: アプリケーション再起動時の設定読み込み（`load_config`）
- **要件 8.1**: ローカル設定ファイルへの保存
- **要件 9.2**: プラットフォーム固有のファイルパス対応

## エラーハンドリング

すべてのコマンドは`Result<T, String>`を返し、以下のエラーケースを処理します：

1. **ディレクトリ作成失敗**: データディレクトリが作成できない場合
2. **ファイル読み込み失敗**: 設定ファイルの読み込みに失敗した場合
3. **JSON解析失敗**: 設定ファイルの形式が不正な場合
4. **ファイル書き込み失敗**: 設定ファイルの保存に失敗した場合

エラーが発生した場合、詳細なエラーメッセージが返されます。

## 次のステップ

Task 2.1の実装が完了しました。次のタスクは：

- **Task 2.2**: 設定ファイル管理のプロパティテスト（Property 2: Configuration Persistence Round-Trip）
- **Task 2.3**: 暗号化機能の実装（機密データの保護）

## テスト方法

実装をテストするには：

1. アプリケーションを起動
2. ブラウザの開発者コンソールで以下を実行：

```javascript
// Tauriコマンドのインポート
const { invoke } = window.__TAURI__.core;

// 設定の読み込み
const config = await invoke('load_config');
console.log(config);

// 設定の保存
await invoke('save_config', { 
  config: {
    version: '1.0.0',
    servers: [],
    preferences: {
      theme: 'dark',
      language: 'en',
      hono_port: 3000,
      log_level: 'info'
    }
  }
});

// データディレクトリの取得
const dataDir = await invoke('get_app_data_dir_path');
console.log('Data directory:', dataDir);
```

## ファイル構成

```
redmine-desktop-client/
├── src-tauri/
│   ├── Cargo.toml                    # 依存関係に `dirs` を追加
│   └── src/
│       └── lib.rs                    # Tauriコマンドの実装
├── src/
│   ├── types.ts                      # TypeScript型定義
│   ├── tauri-commands.ts             # Tauriコマンドのバインディング
│   └── examples/
│       └── config-usage.ts           # 使用例
└── docs/
    └── TASK-2.1-IMPLEMENTATION.md    # このドキュメント
```
