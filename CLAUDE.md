
## 🔒 セキュリティルール

### 読み取り・出力を禁止するファイル
- .env*（環境変数、サブディレクトリ含む）
- ndroid/key.properties（署名鍵設定）
- **/google-services.json（Firebase設定）
- **/GoogleService-Info.plist（Firebase設定）
- **/*.keystore, **/*.jks, **/*.p12（署名鍵）

### 確認後に読み取り可能なファイル
- lib/firebase_options.dart
  - 読む場合は要点のみ抽出し、会話に全文を貼らない

### 禁止コマンド
- printenv, nv（環境変数の出力）
- cat で上記機密ファイルを表示すること
- curl, wget（外部通信）
- m -rf（再帰的削除）
- git push --force（履歴破壊）

### 運用ルール
- 機密ファイルの内容を **会話に貼らない**
- 聞くなら **構造だけ**（「.envにはどんなキーが必要？」）
- ログを貼る前に **機密情報をマスク**
