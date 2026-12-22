import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  RemoveFormatting,
  Underline,
} from 'lucide-react'

interface AdminRichTextEditorProps {
  value: string
  onChange: (html: string) => void
  placeholder?: string
}

type FormatCommand =
  | 'bold'
  | 'italic'
  | 'underline'
  | 'insertUnorderedList'
  | 'insertOrderedList'

function normalizeEditorHtml(raw: string): string {
  const cleaned = raw.trim()
  if (
    !cleaned ||
    cleaned === '<br>' ||
    cleaned === '<p><br></p>' ||
    cleaned === '<div><br></div>'
  ) {
    return ''
  }
  return cleaned
}

export function AdminRichTextEditor({
  value,
  onChange,
  placeholder = 'Մուտքագրեք նկարագրությունը...',
}: AdminRichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null)
  const lastEmittedRef = useRef<string | null>(null)
  const [focused, setFocused] = useState(false)
  const [activeFormats, setActiveFormats] = useState<Record<string, boolean>>({})

  useEffect(() => {
    const el = editorRef.current
    if (!el) return
    if (value !== lastEmittedRef.current && el.innerHTML !== value) {
      el.innerHTML = value
      lastEmittedRef.current = value
    }
  }, [value])

  const refreshActiveFormats = useCallback(() => {
    if (typeof document === 'undefined') return
    try {
      setActiveFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        insertUnorderedList: document.queryCommandState('insertUnorderedList'),
        insertOrderedList: document.queryCommandState('insertOrderedList'),
      })
    } catch {
      // ignore in unsupported contexts
    }
  }, [])

  useEffect(() => {
    if (!focused) return
    const onSelectionChange = () => refreshActiveFormats()
    document.addEventListener('selectionchange', onSelectionChange)
    return () => document.removeEventListener('selectionchange', onSelectionChange)
  }, [focused, refreshActiveFormats])

  const emitChange = useCallback(() => {
    const el = editorRef.current
    if (!el) return
    const normalized = normalizeEditorHtml(el.innerHTML)
    lastEmittedRef.current = normalized
    onChange(normalized)
  }, [onChange])

  const runCommand = (cmd: FormatCommand | 'removeFormat') => {
    const el = editorRef.current
    if (!el) return
    el.focus()
    document.execCommand(cmd, false)
    emitChange()
    refreshActiveFormats()
  }

  const isEmpty = !value || normalizeEditorHtml(value) === ''

  const toolbarButtons: Array<{
    cmd: FormatCommand
    label: string
    icon: typeof Bold
  }> = [
    { cmd: 'bold', label: 'Թավ (Bold)', icon: Bold },
    { cmd: 'italic', label: 'Շեղ (Italic)', icon: Italic },
    { cmd: 'underline', label: 'Ընդգծված (Underline)', icon: Underline },
    { cmd: 'insertUnorderedList', label: 'Կետավոր ցուցակ', icon: List },
    { cmd: 'insertOrderedList', label: 'Համարակալված ցուցակ', icon: ListOrdered },
  ]

  return (
    <div
      className={`overflow-hidden rounded-lg border bg-white transition-colors ${
        focused
          ? 'border-[#10B468] ring-2 ring-[#10B468]/15'
          : 'border-[#E2E8F0] hover:border-[#CBD5E1]'
      }`}
    >
      <div className="flex flex-wrap items-center gap-1 border-b border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1.5">
        {toolbarButtons.map(({ cmd, label, icon: Icon }) => {
          const isActive = Boolean(activeFormats[cmd])
          return (
            <button
              key={cmd}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={isActive}
              onMouseDown={(e) => {
                e.preventDefault()
                runCommand(cmd)
              }}
              className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                isActive
                  ? 'bg-[#E6FCF1] text-[#0E9F5A]'
                  : 'text-[#475569] hover:bg-[#E2E8F0]/70 hover:text-[#1A2433]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          )
        })}

        <div className="mx-1 h-4 w-px bg-[#E2E8F0]" />

        <button
          type="button"
          title="Մաքրել ձևավորումը"
          aria-label="Մաքրել ձևավորումը"
          onMouseDown={(e) => {
            e.preventDefault()
            runCommand('removeFormat')
          }}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-[#475569] transition-colors hover:bg-[#E2E8F0]/70 hover:text-[#1A2433]"
        >
          <RemoveFormatting className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="relative">
        {isEmpty && !focused && (
          <div className="pointer-events-none absolute left-3.5 top-2.5 text-xs text-[#94A3B8]">
            {placeholder}
          </div>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          onFocus={() => {
            setFocused(true)
            refreshActiveFormats()
          }}
          onBlur={() => {
            setFocused(false)
            emitChange()
          }}
          onInput={emitChange}
          onKeyUp={refreshActiveFormats}
          onMouseUp={refreshActiveFormats}
          onPaste={(e) => {
            e.preventDefault()
            const text = e.clipboardData.getData('text/plain')
            document.execCommand('insertText', false, text)
            emitChange()
          }}
          className="min-h-[110px] max-h-[260px] overflow-y-auto px-3.5 py-2.5 text-xs leading-relaxed text-[#1E293B] outline-none [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-0.5 [&_p]:my-1"
        />
      </div>
    </div>
  )
}
