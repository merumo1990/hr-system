'use client'

import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import { useEffect } from 'react'

// 挿入できる従業員変数の定義
export const EMPLOYEE_VARIABLES = [
  { label: '姓', variable: '{{last_name}}', category: '基本情報' },
  { label: '名', variable: '{{first_name}}', category: '基本情報' },
  { label: '氏名（姓名）', variable: '{{last_name}}{{first_name}}', category: '基本情報' },
  { label: 'メールアドレス', variable: '{{email}}', category: '基本情報' },
  { label: '入社日', variable: '{{join_date}}', category: '雇用情報' },
  { label: '部署', variable: '{{department}}', category: '雇用情報' },
  { label: '役職', variable: '{{position}}', category: '雇用情報' },
  { label: '雇用形態', variable: '{{employment_type}}', category: '雇用情報' },
  { label: '勤務地', variable: '{{location}}', category: '雇用情報' },
  { label: '在籍状況', variable: '{{status}}', category: '雇用情報' },
  { label: '今日の日付', variable: '{{today}}', category: 'システム' },
]

type Props = {
  content: string
  onChange: (html: string) => void
  onInsertVariable?: (v: string) => void
}

export default function DocumentEditor({ content, onChange }: Props) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
    ],
    content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML())
    },
    editorProps: {
      attributes: {
        style: 'min-height: 500px; padding: 2rem; font-size: 1.5rem; line-height: 1.8; outline: none;',
      },
    },
  })

  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content, false)
    }
  }, [content])

  if (!editor) return null

  const btnStyle = (active: boolean) => ({
    padding: '0.5rem 0.8rem',
    background: active ? '#667eea' : 'transparent',
    color: active ? 'white' : '#555',
    border: '1px solid #e5e7eb',
    borderRadius: '0.4rem',
    fontSize: '1.3rem',
    fontWeight: 700,
    cursor: 'pointer',
    minWidth: '32px',
  })

  return (
    <div style={{ border: '2px solid #e5e7eb', borderRadius: '1rem', overflow: 'hidden', background: 'white' }}>
      {/* ツールバー */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0.4rem',
        padding: '1rem 1.5rem',
        borderBottom: '2px solid #e5e7eb',
        background: '#f9fafb',
      }}>
        <button onClick={() => editor.chain().focus().toggleBold().run()} style={btnStyle(editor.isActive('bold'))}>B</button>
        <button onClick={() => editor.chain().focus().toggleItalic().run()} style={{ ...btnStyle(editor.isActive('italic')), fontStyle: 'italic' }}>I</button>
        <button onClick={() => editor.chain().focus().toggleUnderline().run()} style={{ ...btnStyle(editor.isActive('underline')), textDecoration: 'underline' }}>U</button>
        <button onClick={() => editor.chain().focus().toggleStrike().run()} style={{ ...btnStyle(editor.isActive('strike')), textDecoration: 'line-through' }}>S</button>

        <div style={{ width: '1px', background: '#e5e7eb', margin: '0 0.4rem' }} />

        <button onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} style={btnStyle(editor.isActive('heading', { level: 1 }))}>H1</button>
        <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} style={btnStyle(editor.isActive('heading', { level: 2 }))}>H2</button>
        <button onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} style={btnStyle(editor.isActive('heading', { level: 3 }))}>H3</button>

        <div style={{ width: '1px', background: '#e5e7eb', margin: '0 0.4rem' }} />

        <button onClick={() => editor.chain().focus().setTextAlign('left').run()} style={btnStyle(editor.isActive({ textAlign: 'left' }))}>≡</button>
        <button onClick={() => editor.chain().focus().setTextAlign('center').run()} style={btnStyle(editor.isActive({ textAlign: 'center' }))}>≡</button>
        <button onClick={() => editor.chain().focus().setTextAlign('right').run()} style={btnStyle(editor.isActive({ textAlign: 'right' }))}>≡</button>

        <div style={{ width: '1px', background: '#e5e7eb', margin: '0 0.4rem' }} />

        <button onClick={() => editor.chain().focus().toggleBulletList().run()} style={btnStyle(editor.isActive('bulletList'))}>•≡</button>
        <button onClick={() => editor.chain().focus().toggleOrderedList().run()} style={btnStyle(editor.isActive('orderedList'))}>1≡</button>

        <div style={{ width: '1px', background: '#e5e7eb', margin: '0 0.4rem' }} />

        <button onClick={() => editor.chain().focus().undo().run()} style={btnStyle(false)}>↩</button>
        <button onClick={() => editor.chain().focus().redo().run()} style={btnStyle(false)}>↪</button>
      </div>

      {/* エディタ本体 */}
      <EditorContent editor={editor} />
    </div>
  )
}
