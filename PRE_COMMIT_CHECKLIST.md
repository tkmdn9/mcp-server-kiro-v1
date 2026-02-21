# Git コミット前チェックリスト

このファイルは、Gitにコミットする前に確認すべき項目のチェックリストです。

## ✅ セキュリティチェック

- [x] `.env` ファイルが `.gitignore` に含まれている
- [x] `.env` ファイルがGitに追跡されていない
- [x] `.env.example` にはサンプル値のみが含まれている
- [x] コード内にハードコードされたAPIキーがない（テスト用ダミー値のみ）
- [x] README.mdにサンプルの認証情報のみが含まれている

## 📋 コミット前の確認コマンド

```bash
# 1. .envが追跡されていないことを確認
git status | grep ".env"
# 出力なし、または "Ignored files" セクションに表示されればOK

# 2. 無視されているファイルを確認
git status --ignored
# .env が "Ignored files" に含まれていることを確認

# 3. ステージングされたファイルを確認
git status --short
# .env が表示されていないことを確認

# 4. 機密情報が含まれていないか最終確認
git diff --cached | grep -i "api.*key" | grep -v "your_api_key_here"
# テスト用のダミー値のみが表示されることを確認
```

## 🚀 安全にコミットする手順

```bash
# 1. すべての変更をステージング
git add -A

# 2. ステータス確認（.envが含まれていないこと）
git status

# 3. コミット
git commit -m "Initial commit: Redmine MCP Server"

# 4. リモートリポジトリにプッシュ
git remote add origin <your-repository-url>
git push -u origin main
```

## ⚠️ 注意事項

### 絶対にコミットしてはいけないもの

- `.env` ファイル（実際の設定値）
- 実際のAPIキー
- 本番環境のURL
- パスワードやトークン
- 個人情報

### コミットしても良いもの

- `.env.example`（サンプル値のみ）
- ソースコード
- テストコード（ダミー値使用）
- ドキュメント
- 設定ファイル（機密情報なし）

## 🔧 トラブルシューティング

### 誤って.envをコミットしてしまった場合

```bash
# まだプッシュしていない場合
git reset HEAD .env
git commit --amend

# すでにプッシュしてしまった場合
# 1. .envを削除
git rm --cached .env
git commit -m "Remove sensitive .env file"
git push --force

# 2. APIキーを無効化して新しいものを生成
# Redmineの管理画面で実施

# 3. 履歴から完全に削除（必要な場合）
git filter-repo --path .env --invert-paths
```

## 📚 参考資料

- [SECURITY.md](./SECURITY.md) - セキュリティガイドライン
- [.gitignore](./.gitignore) - 無視するファイルの設定
- [.env.example](./.env.example) - 環境変数のサンプル
