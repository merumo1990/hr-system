'use client'

import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import { Table, TableRow, TableCell, TableHeader } from '@tiptap/extension-table'
import { TextStyle, Color } from '@tiptap/extension-text-style'
import { useEffect, useState } from 'react'

// 挿入できる従業員変数の定義
export const EMPLOYEE_VARIABLES = [
  // 基本情報
  { label: '姓', variable: '{{last_name}}', category: '基本情報' },
  { label: '名', variable: '{{first_name}}', category: '基本情報' },
  { label: '氏名（姓名）', variable: '{{last_name}}{{first_name}}', category: '基本情報' },
  { label: 'メールアドレス', variable: '{{email}}', category: '基本情報' },
  // 雇用情報
  { label: '入社日', variable: '{{join_date}}', category: '雇用情報' },
  { label: '部署', variable: '{{department}}', category: '雇用情報' },
  { label: '役職', variable: '{{position}}', category: '雇用情報' },
  { label: '雇用形態', variable: '{{employment_type}}', category: '雇用情報' },
  { label: '勤務地', variable: '{{location}}', category: '雇用情報' },
  { label: '在籍状況', variable: '{{status}}', category: '雇用情報' },
  // 会社情報
  { label: '会社名', variable: '{{company_name}}', category: '会社情報' },
  { label: '会社電話番号', variable: '{{company_phone}}', category: '会社情報' },
  { label: '会社郵便番号', variable: '{{company_postal_code}}', category: '会社情報' },
  { label: '会社住所', variable: '{{company_address}}', category: '会社情報' },
  { label: '代表者名', variable: '{{company_representative}}', category: '会社情報' },
  { label: '代表者名（ヨミガナ）', variable: '{{company_representative_kana}}', category: '会社情報' },
  { label: '代表者メール', variable: '{{company_email}}', category: '会社情報' },
  // 事業所情報（従業員の所属事業所）
  { label: '事業所名', variable: '{{office_name}}', category: '会社情報' },
  { label: '事業所住所', variable: '{{office_address}}', category: '会社情報' },
  { label: '事業所電話', variable: '{{office_phone}}', category: '会社情報' },
  // システム
  { label: '今日の日付', variable: '{{today}}', category: 'システム' },
]

type Props = {
  content: string
  onChange: (html: string) => void
}

// テーブル挿入ポップアップ
function TableInsertPopup({ onInsert, onClose }: { onInsert: (rows: number, cols: number) => void; onClose: () => void }) {
  const [hovered, setHovered] = useState<{ r: number; c: number } | null>(null)
  const MAX = 8

  return (
    <div style={{
      position: 'absolute',
      top: '100%',
      left: 0,
      zIndex: 100,
      background: 'white',
      border: '1px solid #e5e7eb',
      borderRadius: '0.8rem',
      boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
      padding: '1rem',
      marginTop: '0.4rem',
    }}>
      <div style={{ fontSize: '1.2rem', color: '#666', marginBottom: '0.8rem', textAlign: 'center' }}>
        {hovered ? `${hovered.r} × ${hovered.c}` : 'サイズを選択'}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${MAX}, 24px)`, gap: '2px' }}>
        {Array.from({ length: MAX * MAX }, (_, i) => {
          const r = Math.floor(i / MAX) + 1
          const c = (i % MAX) + 1
          const active = hovered && r <= hovered.r && c <= hovered.c
          return (
            <div
              key={i}
              onMouseEnter={() => setHovered({ r, c })}
              onClick={() => { onInsert(r, c); onClose() }}
              style={{
                width: 22, height: 22,
                border: `1px solid ${active ? '#667eea' : '#d1d5db'}`,
                background: active ? '#e0e7ff' : 'white',
                cursor: 'pointer',
                borderRadius: '2px',
              }}
            />
          )
        })}
      </div>
    </div>
  )
}

export default function DocumentEditor({ content, onChange }: Props) {
  const [showTablePopup, setShowTablePopup] = useState(false)

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      TextStyle,
      Color,
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML())
    },
    editorProps: {
      attributes: {
        // A4 本文エリア高さ (297mm - 上下余白20mm×2 = 257mm) を最低確保
        style: 'min-height: 257mm; font-size: 1.4rem; line-height: 1.8; outline: none;',
      },
    },
  })

  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      // @ts-ignore
      editor.commands.setContent(content, false)
    }
  }, [content])

  // 変数挿入イベントのリスナー（カーソル位置に挿入）
  useEffect(() => {
    if (!editor) return
    const handler = (e: Event) => {
      const variable = (e as CustomEvent<string>).detail
      editor.chain().focus().insertContent(variable).run()
    }
    document.addEventListener('insertVariable', handler)
    return () => document.removeEventListener('insertVariable', handler)
  }, [editor])

  // クリックでポップアップ閉じる
  useEffect(() => {
    if (!showTablePopup) return
    const close = () => setShowTablePopup(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [showTablePopup])

  if (!editor) return null

  const btn = (active: boolean, onClick: () => void, label: string, title?: string, extraStyle?: object) => (
    <button
      onMouseDown={(e) => { e.preventDefault(); onClick() }}
      title={title || label}
      style={{
        padding: '0.4rem 0.7rem',
        background: active ? '#667eea' : 'transparent',
        color: active ? 'white' : '#444',
        border: `1px solid ${active ? '#667eea' : '#d1d5db'}`,
        borderRadius: '0.4rem',
        fontSize: '1.2rem',
        fontWeight: 600,
        cursor: 'pointer',
        minWidth: '30px',
        lineHeight: 1.4,
        whiteSpace: 'nowrap',
        ...extraStyle,
      }}
    >
      {label}
    </button>
  )

  const sep = () => <div style={{ width: '1px', background: '#e5e7eb', margin: '0 0.3rem', alignSelf: 'stretch' }} />

  const inTable = editor.isActive('table')

  return (
    <div style={{ border: '2px solid #e5e7eb', borderRadius: '1rem', overflow: 'visible', background: 'white', position: 'relative' }}>

      {/* ツールバー */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0.3rem',
        padding: '0.8rem 1.2rem',
        borderBottom: '2px solid #e5e7eb',
        background: '#f9fafb',
        alignItems: 'center',
        position: 'sticky',
        top: 0,
        zIndex: 10,
        borderRadius: '1rem 1rem 0 0',
      }}>

        {/* テキストスタイル */}
        <div style={{ fontSize: '1.1rem', color: '#999', fontWeight: 600, padding: '0 0.3rem' }}>文字</div>
        {btn(editor.isActive('bold'), () => editor.chain().focus().toggleBold().run(), 'B', '太字', { fontWeight: 900 })}
        {btn(editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run(), 'I', '斜体', { fontStyle: 'italic' })}
        {btn(editor.isActive('underline'), () => editor.chain().focus().toggleUnderline().run(), 'U', '下線', { textDecoration: 'underline' })}
        {btn(editor.isActive('strike'), () => editor.chain().focus().toggleStrike().run(), 'S̶', '取り消し線', { textDecoration: 'line-through' })}
        {sep()}

        {/* 見出し */}
        <div style={{ fontSize: '1.1rem', color: '#999', fontWeight: 600, padding: '0 0.3rem' }}>見出し</div>
        {btn(editor.isActive('heading', { level: 1 }), () => editor.chain().focus().toggleHeading({ level: 1 }).run(), 'H1')}
        {btn(editor.isActive('heading', { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run(), 'H2')}
        {btn(editor.isActive('heading', { level: 3 }), () => editor.chain().focus().toggleHeading({ level: 3 }).run(), 'H3')}
        {sep()}

        {/* 配置 */}
        <div style={{ fontSize: '1.1rem', color: '#999', fontWeight: 600, padding: '0 0.3rem' }}>配置</div>
        {btn(editor.isActive({ textAlign: 'left' }), () => editor.chain().focus().setTextAlign('left').run(), '⬛︎左')}
        {btn(editor.isActive({ textAlign: 'center' }), () => editor.chain().focus().setTextAlign('center').run(), '中央')}
        {btn(editor.isActive({ textAlign: 'right' }), () => editor.chain().focus().setTextAlign('right').run(), '右⬛︎')}
        {sep()}

        {/* リスト */}
        <div style={{ fontSize: '1.1rem', color: '#999', fontWeight: 600, padding: '0 0.3rem' }}>リスト</div>
        {btn(editor.isActive('bulletList'), () => editor.chain().focus().toggleBulletList().run(), '• 箇条書き')}
        {btn(editor.isActive('orderedList'), () => editor.chain().focus().toggleOrderedList().run(), '1. 番号付き')}
        {sep()}

        {/* テーブル挿入 */}
        <div style={{ fontSize: '1.1rem', color: '#999', fontWeight: 600, padding: '0 0.3rem' }}>表</div>
        <div style={{ position: 'relative' }} onMouseDown={(e) => e.stopPropagation()}>
          <button
            onMouseDown={(e) => { e.preventDefault(); setShowTablePopup(v => !v) }}
            style={{
              padding: '0.4rem 0.8rem',
              background: showTablePopup ? '#667eea' : 'transparent',
              color: showTablePopup ? 'white' : '#444',
              border: '1px solid #d1d5db',
              borderRadius: '0.4rem',
              fontSize: '1.2rem',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            ＋表を挿入 ▾
          </button>
          {showTablePopup && (
            <TableInsertPopup
              onInsert={(rows, cols) => {
                editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run()
              }}
              onClose={() => setShowTablePopup(false)}
            />
          )}
        </div>

        {/* テーブル内操作（テーブル選択中のみ表示） */}
        {inTable && (
          <>
            {sep()}
            <div style={{ fontSize: '1.1rem', color: '#667eea', fontWeight: 700, padding: '0 0.3rem' }}>行</div>
            {btn(false, () => editor.chain().focus().addRowBefore().run(), '↑行追加', '上に行を追加')}
            {btn(false, () => editor.chain().focus().addRowAfter().run(), '↓行追加', '下に行を追加')}
            {btn(false, () => editor.chain().focus().deleteRow().run(), '行削除', '行を削除', { color: '#ef4444', borderColor: '#fca5a5' })}
            {sep()}
            <div style={{ fontSize: '1.1rem', color: '#667eea', fontWeight: 700, padding: '0 0.3rem' }}>列</div>
            {btn(false, () => editor.chain().focus().addColumnBefore().run(), '←列追加', '左に列を追加')}
            {btn(false, () => editor.chain().focus().addColumnAfter().run(), '→列追加', '右に列を追加')}
            {btn(false, () => editor.chain().focus().deleteColumn().run(), '列削除', '列を削除', { color: '#ef4444', borderColor: '#fca5a5' })}
            {sep()}
            <div style={{ fontSize: '1.1rem', color: '#667eea', fontWeight: 700, padding: '0 0.3rem' }}>セル</div>
            {btn(false, () => editor.chain().focus().mergeCells().run(), 'セル結合', 'セルを結合')}
            {btn(false, () => editor.chain().focus().splitCell().run(), 'セル分割', 'セルを分割')}
            {btn(false, () => editor.chain().focus().toggleHeaderRow().run(), 'ヘッダ行', 'ヘッダ行の切り替え')}
            {btn(false, () => editor.chain().focus().deleteTable().run(), '表を削除', '表全体を削除', { color: '#ef4444', borderColor: '#fca5a5' })}
          </>
        )}

        {sep()}
        {/* 元に戻す・やり直し */}
        {btn(false, () => editor.chain().focus().undo().run(), '↩ 元に戻す')}
        {btn(false, () => editor.chain().focus().redo().run(), '↪ やり直し')}
      </div>

      {/* A4 用紙エリア：グレー背景 + 白い用紙（全幅表示） */}
      <div style={{
        background: '#c8c8c8',
        padding: '1.5rem 0.5rem 2rem',
        borderRadius: '0 0 1rem 1rem',
        overflowX: 'auto',
      }}>
        {/* テーブルCSS */}
        <style>{`
          .tiptap table {
            border-collapse: collapse;
            width: 100%;
            min-width: 0 !important;
            margin: 1.5rem 0;
            table-layout: fixed;
          }
          .tiptap table td,
          .tiptap table th {
            border: 1px solid #555;
            padding: 0.6rem 0.8rem;
            vertical-align: top;
            position: relative;
            min-width: 60px;
            font-size: 1.4rem;
            line-height: 1.6;
          }
          .tiptap table th {
            background: #f3f4f6;
            font-weight: 700;
          }
          .tiptap table .selectedCell:after {
            background: rgba(102, 126, 234, 0.15);
            content: "";
            left: 0; right: 0; top: 0; bottom: 0;
            pointer-events: none;
            position: absolute;
            z-index: 2;
          }
          .tiptap table .column-resize-handle {
            background-color: #667eea;
            bottom: -2px;
            pointer-events: none;
            position: absolute;
            right: -2px;
            top: 0;
            width: 4px;
          }
          .tiptap p { margin: 0; }
          .tiptap h1 { font-size: 2.4rem; font-weight: 900; margin: 1rem 0; }
          .tiptap h2 { font-size: 2rem; font-weight: 800; margin: 0.8rem 0; }
          .tiptap h3 { font-size: 1.8rem; font-weight: 700; margin: 0.6rem 0; }
          .tiptap ul, .tiptap ol { padding-left: 2rem; }
          .tableWrapper { overflow-x: auto; }
        `}</style>

        {/* 白い用紙：エディター列の全幅を使用 */}
        <div style={{
          width: '100%',
          minHeight: '297mm',
          background: 'white',
          boxShadow: '0 4px 24px rgba(0,0,0,0.28)',
          padding: '20mm',
          boxSizing: 'border-box',
        }}>
          <EditorContent editor={editor} />
        </div>

        {/* 用紙サイズ表示 */}
        <div style={{
          textAlign: 'center',
          marginTop: '1rem',
          fontSize: '1.1rem',
          color: '#888',
          fontWeight: 500,
        }}>
          A4 (210 × 297 mm)
        </div>
      </div>
    </div>
  )
}
