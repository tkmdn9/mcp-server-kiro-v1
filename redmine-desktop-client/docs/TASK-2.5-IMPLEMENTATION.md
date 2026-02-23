# Task 2.5: 設定バックアップ機能の実装

## 概要

設定変更前の自動バックアップ作成機能を実装しました。この機能により、設定ファイルの変更前に自動的にバックアップが作成され、最新5件のバックアップが保持されます。

## 実装内容

### 1. バックアップディレクトリの管理

**関数**: `get_backups_dir()`

アプリデータディレクトリ内に`backups/`ディレクトリを作成・管理します。

```rust
fn get_backups_dir() -> Result<PathBuf, String> {
    let app_dir = get_app_data_dir()?;
    let backups_dir = app_dir.join("backups");
    
    if !backups_dir.exists() {
        fs::create_dir_all(&backups_dir)
            .map_err(|e| format!("Failed to create backups directory: {}", e))?;
    }
    
    Ok(backups_dir)
}
```

### 2. バックアップ作成機能

**関数**: `create_config_backup()`

設定ファイルのバックアップを作成します。以下の特徴があります：

- タイムスタンプ付きファイル名: `config.backup.YYYYMMDD_HHMMSS.json`
- 設定ファイルが存在しない場合は何もしない
- バックアップ失敗時もエラーにせず、警告ログのみ出力
- バックアップ作成後、古いバックアップを自動削除

```rust
fn create_config_backup() -> Result<(), String> {
    let config_path = get_config_path()?;
    
    if !config_path.exists() {
        return Ok(());
    }
    
    let backups_dir = get_backups_dir()?;
    let timestamp = chrono::Local::now().format("%Y%m%d_%H%M%S").to_string();
    let backup_filename = format!("config.backup.{}.json", timestamp);
    let backup_path = backups_dir.join(&backup_filename);
    
    match fs::copy(&config_path, &backup_path) {
        Ok(_) => {
            if let Err(e) = cleanup_old_backups(&backups_dir) {
                eprintln!("Warning: Failed to cleanup old backups: {}", e);
            }
            Ok(())
        }
        Err(e) => {
            eprintln!("Warning: Failed to create backup: {}", e);
            Ok(())
        }
    }
}
```

### 3. 古いバックアップの自動削除

**関数**: `cleanup_old_backups()`

最新5件のバックアップを保持し、古いものを削除します。

```rust
fn cleanup_old_backups(backups_dir: &PathBuf) -> Result<(), String> {
    let mut backups: Vec<(PathBuf, std::time::SystemTime)> = Vec::new();
    
    for entry in fs::read_dir(backups_dir)? {
        let entry = entry?;
        let path = entry.path();
        
        if let Some(filename) = path.file_name() {
            if let Some(name) = filename.to_str() {
                if name.starts_with("config.backup.") && name.ends_with(".json") {
                    if let Ok(metadata) = fs::metadata(&path) {
                        if let Ok(modified) = metadata.modified() {
                            backups.push((path, modified));
                        }
                    }
                }
            }
        }
    }
    
    // Sort by modification time (newest first)
    backups.sort_by(|a, b| b.1.cmp(&a.1));
    
    // Delete backups beyond the 5 most recent
    for (path, _) in backups.iter().skip(5) {
        if let Err(e) = fs::remove_file(path) {
            eprintln!("Warning: Failed to delete old backup {:?}: {}", path, e);
        }
    }
    
    Ok(())
}
```

### 4. save_configコマンドの拡張

`save_config`コマンドを拡張して、設定保存前にバックアップを作成するようにしました。

```rust
#[tauri::command]
fn save_config(config: AppConfig) -> Result<(), String> {
    // Create backup before saving
    create_config_backup()?;
    
    let config_path = get_config_path()?;
    
    let config_str = serde_json::to_string_pretty(&config)
        .map_err(|e| format!("Failed to serialize config: {}", e))?;
    
    fs::write(&config_path, config_str)
        .map_err(|e| format!("Failed to write config file: {}", e))?;
    
    Ok(())
}
```

## バックアップファイルの場所

### macOS
```
~/Library/Application Support/redmine-desktop-client/backups/
```

### Windows
```
C:\Users\<username>\AppData\Roaming\redmine-desktop-client\backups\
```

### Linux
```
~/.local/share/redmine-desktop-client/backups/
```

## バックアップファイル名の形式

```
config.backup.20240115_143022.json
config.backup.20240115_143045.json
config.backup.20240115_143100.json
```

形式: `config.backup.YYYYMMDD_HHMMSS.json`

## 動作フロー

1. ユーザーが設定を保存
2. `save_config`コマンドが呼ばれる
3. `create_config_backup()`が実行される
   - 現在の設定ファイルが存在するか確認
   - 存在する場合、タイムスタンプ付きでバックアップを作成
   - バックアップ作成後、`cleanup_old_backups()`を実行
   - 最新5件以外のバックアップを削除
4. 新しい設定を保存

## エラーハンドリング

- バックアップ作成失敗時: 警告ログを出力するが、設定保存は継続
- 古いバックアップ削除失敗時: 警告ログを出力するが、処理は継続
- 設定ファイルが存在しない場合: バックアップをスキップ

この設計により、バックアップ機能の失敗が設定保存操作全体を妨げることはありません。

## テスト

以下のテストケースを実装しました：

1. `test_create_config_backup_creates_backup_file`: バックアップファイルが正しく作成されることを確認
2. `test_cleanup_old_backups_keeps_only_latest_5`: 最新5件のみが保持されることを確認
3. `test_backup_does_not_fail_when_no_config_exists`: 設定ファイルが存在しない場合でも失敗しないことを確認
4. `test_backup_filename_format`: バックアップファイル名の形式が正しいことを確認
5. `test_save_config_creates_backup_before_save`: save_configがバックアップを作成することを確認

## 依存関係

新たに追加した依存関係：

- `chrono = "0.4"`: タイムスタンプ生成用
- `uuid = "1.0"` (dev-dependencies): テスト用

## 要件の充足

この実装は以下の要件を満たしています：

- **Requirement 8.5**: "THE Tauri_Backend SHALL create backup copies of the configuration file before modifications"
  - ✅ 設定変更前に自動バックアップを作成
  - ✅ タイムスタンプ付きファイル名で管理
  - ✅ 最新5件を保持、古いものは自動削除
  - ✅ バックアップ失敗時もエラーにせず、警告ログのみ出力

## 使用例

フロントエンドから設定を保存する場合：

```typescript
import { invoke } from '@tauri-apps/api/core';

// 設定を保存（自動的にバックアップが作成される）
await invoke('save_config', {
  config: {
    version: '1.0.0',
    servers: [...],
    preferences: {...}
  }
});
```

バックアップは自動的に作成され、ユーザーが意識する必要はありません。
