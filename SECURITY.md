# セキュリティガイドライン

## 機密情報の取り扱い

このプロジェクトをGitにコミットする前に、以下の点を確認してください：

### ✅ コミット前チェックリスト

- [ ] `.env` ファイルが `.gitignore` に含まれている
- [ ] `.env` ファイルに実際のAPIキーやURLが含まれていない（`.env.example`のみコミット）
- [ ] コード内にハードコードされたAPIキーやパスワードがない
- [ ] `README.md` にサンプルの認証情報のみが含まれている
- [ ] テストファイルに実際の認証情報が含まれていない

### 🔒 保護すべき情報

以下の情報は**絶対に**Gitにコミットしないでください：

1. **APIキー**: `REDMINE_API_KEY`
2. **実際のRedmine URL**: 本番環境のURL
3. **認証トークン**: あらゆる種類の認証トークン
4. **個人情報**: ユーザー名、メールアドレスなど
5. **内部ネットワーク情報**: IPアドレス、ポート番号など

### 📝 安全な設定方法

#### 開発環境

1. `.env.example` をコピー：
   ```bash
   cp .env.example .env
   ```

2. `.env` に実際の値を設定（このファイルはGitに追跡されません）

3. `.env.example` にはサンプル値のみを記載

#### 本番環境

- 環境変数を直接設定するか、シークレット管理サービスを使用
- `.env` ファイルを本番サーバーに配置しない

### 🚨 誤ってコミットしてしまった場合

1. **すぐに対応**：
   ```bash
   # 最新のコミットから削除
   git rm --cached .env
   git commit --amend -m "Remove sensitive file"
   
   # すでにプッシュしている場合
   git push --force
   ```

2. **APIキーを無効化**：
   - Redmineで該当のAPIキーを削除
   - 新しいAPIキーを生成

3. **履歴から完全に削除**（必要な場合）：
   ```bash
   # git-filter-repoを使用（推奨）
   git filter-repo --path .env --invert-paths
   ```

### 📚 参考リンク

- [GitHub: Removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
- [Git: gitignore documentation](https://git-scm.com/docs/gitignore)

## 脆弱性の報告

セキュリティ上の問題を発見した場合は、公開のissueではなく、プロジェクトメンテナーに直接連絡してください。
