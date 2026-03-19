
## ⚛️ Reactコーディングルール（必須）

### コンポーネントをコンポーネント内部に定義してはいけない

```tsx
// ❌ 絶対NG: 毎レンダリングで新しい関数参照 → アンマウント → フォーカス消失
export default function Page() {
  function PostalRow() { return <input /> }  // ← これが原因でinputがリセットされる
  return <PostalRow />
}

// ✅ 正しい: モジュールレベルで定義
function PostalRow({ form, setF }: Props) { return <input /> }
export default function Page() {
  return <PostalRow form={form} setF={setF} />
}
```

**理由**: 関数コンポーネントを別コンポーネントの内部で定義すると、親が再レンダリングするたびに新しい関数参照が生まれ、Reactはそれを「別のコンポーネント型」と判断してアンマウント→リマウントする。これにより入力フォームのフォーカスが毎キーストロークで消える。

**ルール**:
- 新しいReactコンポーネント（JSXを返す関数）は必ずモジュールレベル（ファイルのトップレベル）に定義する
- 必要なデータはpropsで渡す
- ハンドラー関数（`const handleClick = () => {}`）は内部に置いてよい

---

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
