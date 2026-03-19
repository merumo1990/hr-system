'use client'

import { useRef, useEffect } from 'react'

// ─────────────────────────────────────────────
// ImeInput: 日本語IME対応テキスト入力
// defaultValue+refで非制御化し、Reactの再レンダリングが
// IMEセッションやカーソル位置を壊さないようにする
// ─────────────────────────────────────────────
interface ImeInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string
  onChange: (value: string) => void
}

export function ImeInput({ value, onChange, ...props }: ImeInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const composingRef = useRef(false)

  // 外部からvalueが変わった時だけDOMに反映（autoFillやコピーボタン）
  // 自分のonChangeで更新した値は反映しない（二重更新防止）
  useEffect(() => {
    if (!composingRef.current && inputRef.current && inputRef.current.value !== value) {
      inputRef.current.value = value
    }
  }, [value])

  return (
    <input
      {...props}
      ref={inputRef}
      defaultValue={value}
      onChange={e => {
        if (!composingRef.current) onChange(e.target.value)
      }}
      onCompositionStart={() => { composingRef.current = true }}
      onCompositionEnd={e => {
        composingRef.current = false
        onChange((e.target as HTMLInputElement).value)
      }}
    />
  )
}

// ─────────────────────────────────────────────
// NativeInput: 数値・電話番号など非IME入力
// 同じくdefaultValue+refで非制御化し、高速入力時に
// Reactの再レンダリングが文字を消さないようにする
// ─────────────────────────────────────────────
interface NativeInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string
  onChange: (value: string) => void
}

export function NativeInput({ value, onChange, ...props }: NativeInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  // 外部からvalueが変わった時だけDOMに反映
  useEffect(() => {
    if (inputRef.current && inputRef.current.value !== value) {
      inputRef.current.value = value
    }
  }, [value])

  return (
    <input
      {...props}
      ref={inputRef}
      defaultValue={value}
      onChange={e => onChange(e.target.value)}
    />
  )
}

// ─────────────────────────────────────────────
// MoneyInput: 金額入力（フォーカス時は生数字、blur時に3桁カンマ表示）
// ─────────────────────────────────────────────
export function MoneyInput({ value, onChange, ...props }: NativeInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const focusedRef = useRef(false)

  const fmt = (v: string) => {
    const n = parseInt(v.replace(/,/g, ''), 10)
    return isNaN(n) ? '' : n.toLocaleString('ja-JP')
  }

  // 外部からvalueが変わった時（autoFillなど）、未フォーカス中のみ反映
  useEffect(() => {
    if (!focusedRef.current && inputRef.current) {
      inputRef.current.value = fmt(value)
    }
  }, [value])

  return (
    <input
      {...props}
      ref={inputRef}
      type="text"
      inputMode="numeric"
      defaultValue={fmt(value)}
      onFocus={() => {
        focusedRef.current = true
        if (inputRef.current) inputRef.current.value = value || ''
      }}
      onChange={e => {
        const raw = e.target.value.replace(/[^0-9]/g, '')
        onChange(raw)
      }}
      onBlur={() => {
        focusedRef.current = false
        if (inputRef.current) {
          const raw = inputRef.current.value.replace(/[^0-9]/g, '')
          inputRef.current.value = fmt(raw)
          onChange(raw)
        }
      }}
    />
  )
}

// ─────────────────────────────────────────────
// ImeTextarea: 日本語IME対応テキストエリア
// ─────────────────────────────────────────────
interface ImeTextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange' | 'value'> {
  value: string
  onChange: (value: string) => void
}

export function ImeTextarea({ value, onChange, ...props }: ImeTextareaProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const composingRef = useRef(false)

  useEffect(() => {
    if (!composingRef.current && textareaRef.current && textareaRef.current.value !== value) {
      textareaRef.current.value = value
    }
  }, [value])

  return (
    <textarea
      {...props}
      ref={textareaRef}
      defaultValue={value}
      onChange={e => {
        if (!composingRef.current) onChange(e.target.value)
      }}
      onCompositionStart={() => { composingRef.current = true }}
      onCompositionEnd={e => {
        composingRef.current = false
        onChange((e.target as HTMLTextAreaElement).value)
      }}
    />
  )
}
