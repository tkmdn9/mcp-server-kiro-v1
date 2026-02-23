# Task 2.3: 暗号化機能の実装

## 実装概要

プラットフォームのネイティブkeychainを使用した暗号化/復号化機能を実装しました。

## 実装内容

### 1. 依存関係の追加

`Cargo.toml`に`keyring` crateを追加:

```toml
keyring = "3.0"
```

### 2. Tauriコマンドの実装

以下の3つのコマンドを`src-tauri/src/lib.rs`に実装:

#### `encrypt_sensitive_data(server_id: String, data: String)`

- **目的**: 機密データをプラットフォームのkeychainに保存
- **引数**:
  - `server_id`: サーバーの一意識別子（キーとして使用）
  - `data`: 暗号化する機密データ（APIキー、パスワードなど）
- **戻り値**: `Result<(), String>`
- **プラットフォーム対応**:
  - macOS: Keychain
  - Windows: Credential Manager
  - Linux: Secret Service

#### `decrypt_sensitive_data(server_id: String)`

- **目的**: keychainから機密データを取得
- **引数**:
  - `server_id`: サーバーの一意識別子
- **戻り値**: `Result<String, String>` - 復号化されたデータ
- **エラー**: データが存在しない場合やアクセスに失敗した場合

#### `delete_sensitive_data(server_id: String)`

- **目的**: keychainから機密データを削除
- **引数**:
  - `server_id`: サーバーの一意識別子
- **戻り値**: `Result<(), String>`
- **注意**: エントリが存在しない場合も成功として扱う

## セキュリティ要件の実装

### ✅ プラットフォームのネイティブkeychainを使用

`keyring` crateを使用することで、各プラットフォームのネイティブkeychainに自動的に対応:

- **macOS**: Keychain Access経由でデータを保存
- **Windows**: Credential Manager経由でデータを保存
- **Linux**: Secret Service API経由でデータを保存

### ✅ 平文での保存を禁止

- 機密データは`keyring::Entry`を通じてのみ保存
- 設定ファイルには`server_id`のみを保存（参照として使用）
- 実際の機密データはOSのkeychainに暗号化されて保存

### ✅ メモリ内の機密情報の管理

- Rustの所有権システムにより、関数終了時に自動的にメモリがクリア
- `String`型の使用により、スコープ外で自動的にドロップ

## 使用方法

### TypeScript/JavaScriptからの呼び出し

```typescript
import { invoke } from '@tauri-apps/api/core';

// 機密データの暗号化と保存
async function saveApiKey(serverId: string, apiKey: string): Promise<void> {
  try {
    await invoke('encrypt_sensitive_data', {
      serverId: serverId,
      data: apiKey
    });
    console.log('API key saved successfully');
  } catch (error) {
    console.error('Failed to save API key:', error);
    throw error;
  }
}

// 機密データの取得
async function getApiKey(serverId: string): Promise<string> {
  try {
    const apiKey = await invoke<string>('decrypt_sensitive_data', {
      serverId: serverId
    });
    return apiKey;
  } catch (error) {
    console.error('Failed to retrieve API key:', error);
    throw error;
  }
}

// 機密データの削除
async function deleteApiKey(serverId: string): Promise<void> {
  try {
    await invoke('delete_sensitive_data', {
      serverId: serverId
    });
    console.log('API key deleted successfully');
  } catch (error) {
    console.error('Failed to delete API key:', error);
    throw error;
  }
}
```

### サーバー設定との統合例

```typescript
interface ServerConfig {
  id: string;
  name: string;
  command: string;
  args: string[];
  env: Record<string, string>;
}

// サーバー設定を保存（機密データは別途keychain保存）
async function saveServerConfig(config: ServerConfig): Promise<void> {
  // 1. 機密データ（APIキーなど）を抽出
  const apiKey = config.env['REDMINE_API_KEY'];
  
  // 2. 機密データをkeychainに保存
  if (apiKey) {
    await invoke('encrypt_sensitive_data', {
      serverId: config.id,
      data: apiKey
    });
    
    // 3. 設定ファイルからは機密データを削除
    delete config.env['REDMINE_API_KEY'];
  }
  
  // 4. 設定ファイルを保存（機密データなし）
  await invoke('save_config', { config });
}

// サーバー設定を読み込み（機密データをkeychainから取得）
async function loadServerConfig(serverId: string): Promise<ServerConfig> {
  // 1. 設定ファイルから基本情報を読み込み
  const config = await invoke<ServerConfig>('load_config', { serverId });
  
  // 2. keychainから機密データを取得
  try {
    const apiKey = await invoke<string>('decrypt_sensitive_data', {
      serverId: serverId
    });
    config.env['REDMINE_API_KEY'] = apiKey;
  } catch (error) {
    console.warn('No API key found in keychain for server:', serverId);
  }
  
  return config;
}

// サーバー設定を削除（keychainからも削除）
async function deleteServerConfig(serverId: string): Promise<void> {
  // 1. keychainから機密データを削除
  await invoke('delete_sensitive_data', { serverId });
  
  // 2. 設定ファイルから削除
  await invoke('delete_config', { serverId });
}
```

## エラーハンドリング

### 想定されるエラー

1. **Keyringエントリの作成失敗**
   - 原因: プラットフォームのkeychain APIへのアクセス権限がない
   - 対処: ユーザーに権限の確認を促す

2. **データの保存失敗**
   - 原因: Keychainがロックされている、容量不足など
   - 対処: エラーメッセージを表示し、再試行を促す

3. **データの取得失敗**
   - 原因: データが存在しない、アクセス権限がない
   - 対処: 新規にAPIキーを入力するよう促す

4. **データの削除失敗**
   - 原因: アクセス権限がない
   - 対処: エラーメッセージを表示（ただし、エントリが存在しない場合は成功として扱う）

### エラーメッセージの例

```rust
// 実装済みのエラーメッセージ
"Failed to create keyring entry: {error}"
"Failed to store data in keychain: {error}"
"Failed to retrieve data from keychain: {error}"
"Failed to delete data from keychain: {error}"
```

## テスト

### 手動テスト手順

1. **暗号化テスト**:
   ```typescript
   await invoke('encrypt_sensitive_data', {
     serverId: 'test-server-1',
     data: 'my-secret-api-key'
   });
   ```

2. **復号化テスト**:
   ```typescript
   const data = await invoke('decrypt_sensitive_data', {
     serverId: 'test-server-1'
   });
   console.log('Retrieved data:', data); // Should be 'my-secret-api-key'
   ```

3. **削除テスト**:
   ```typescript
   await invoke('delete_sensitive_data', {
     serverId: 'test-server-1'
   });
   ```

4. **削除後の取得テスト（エラー確認）**:
   ```typescript
   try {
     await invoke('decrypt_sensitive_data', {
       serverId: 'test-server-1'
     });
   } catch (error) {
     console.log('Expected error:', error); // Should fail
   }
   ```

### プラットフォーム別の確認方法

#### macOS
```bash
# Keychain Accessアプリで確認
open -a "Keychain Access"
# "redmine-desktop-client"で検索
```

#### Windows
```powershell
# Credential Managerで確認
control /name Microsoft.CredentialManager
# "redmine-desktop-client"で検索
```

#### Linux
```bash
# Secret Serviceの確認（Seahorseなど）
seahorse
# "redmine-desktop-client"で検索
```

## 要件の充足

### Requirement 8.2: 設定データの永続化
✅ **"THE Tauri_Backend SHALL encrypt sensitive configuration data such as API keys and passwords"**

- プラットフォームのネイティブkeychainを使用
- APIキーやパスワードを暗号化して保存
- 平文での保存を完全に回避

## 次のステップ

1. **Task 2.4**: 暗号化機能のプロパティテスト実装
   - Property 5: Sensitive Data Encryptionの検証
   - ラウンドトリップテスト（暗号化→復号化）
   - 複数サーバーの独立性テスト

2. **統合**: Hono APIとの連携
   - サーバー設定保存時の自動暗号化
   - サーバー設定読み込み時の自動復号化
   - サーバー削除時のkeychain クリーンアップ

## 注意事項

1. **プラットフォーム依存性**: 
   - 各プラットフォームでkeychainサービスが利用可能である必要があります
   - Linux環境では`libsecret`がインストールされている必要があります

2. **ユーザー権限**:
   - 初回アクセス時にOSがユーザーに権限を求める場合があります
   - ユーザーが権限を拒否した場合、機能が使用できません

3. **データの永続性**:
   - Keychainに保存されたデータはアプリケーションをアンインストールしても残ります
   - 完全なクリーンアップには手動でkeychainからの削除が必要です

4. **サービス名の一意性**:
   - サービス名として`"redmine-desktop-client"`を使用
   - 他のアプリケーションとの衝突を避けるため、変更しないでください
