import { useState, useRef, useEffect, useCallback } from 'react'
import { chatStream } from '../services/api.ts'

interface Message {
  role: 'user' | 'assistant'
  content: string
}

interface ChatPanelProps {
  contextType: 'meetpoint' | 'trip'
  contextData: unknown | null
}

export default function ChatPanel({ contextType, contextData }: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isCollapsed, setIsCollapsed] = useState(true)
  const sessionIdRef = useRef<string>(crypto.randomUUID())
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = useCallback((text: string) => {
    if (!text.trim() || isLoading) return

    const userMsg: Message = { role: 'user', content: text.trim() }
    const assistantMsg: Message = { role: 'assistant', content: '' }

    setMessages(prev => [...prev, userMsg, assistantMsg])
    setInput('')
    setIsLoading(true)

    chatStream(
      {
        session_id: sessionIdRef.current,
        message: text.trim(),
        context_type: contextType,
        context_data: contextData,
      },
      (chunk: string) => {
        setMessages(prev => {
          const updated = [...prev]
          const last = updated[updated.length - 1]
          if (last && last.role === 'assistant') {
            updated[updated.length - 1] = { ...last, content: last.content + chunk }
          }
          return updated
        })
      },
      () => {
        setIsLoading(false)
      },
      (err: string) => {
        setMessages(prev => {
          const updated = [...prev]
          const last = updated[updated.length - 1]
          if (last && last.role === 'assistant') {
            updated[updated.length - 1] = { ...last, content: `[错误] ${err}` }
          }
          return updated
        })
        setIsLoading(false)
      },
    )
  }, [isLoading, contextType, contextData])

  const handleSend = () => {
    sendMessage(input)
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleAISuggestion = () => {
    sendMessage('请分析当前方案并给出你的建议')
  }

  const showSuggestionButton = contextData != null && messages.length === 0

  return (
    <div style={{
      borderTop: '1px solid #e0e0e0',
      background: '#fafafa',
      borderRadius: 8,
      overflow: 'hidden',
    }}>
      {/* Toggle button */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        style={{
          width: '100%',
          padding: '10px 16px',
          border: 'none',
          background: isCollapsed ? '#f5f5f5' : '#e3f2fd',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 14,
          fontWeight: 500,
          color: '#333',
        }}
      >
        <span>{'\uD83D\uDCAC'} AI 助手</span>
        <span style={{ fontSize: 12 }}>{isCollapsed ? '▲' : '▼'}</span>
      </button>

      {/* Expanded panel */}
      {!isCollapsed && (
        <div style={{ display: 'flex', flexDirection: 'column', height: 350 }}>
          {/* Message history */}
          <div style={{
            flex: 1,
            overflowY: 'auto',
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}>
            {messages.length === 0 && (
              <div style={{ color: '#999', textAlign: 'center', marginTop: 24, fontSize: 13 }}>
                向 AI 助手提问，获取智能建议
              </div>
            )}
            {messages.map((msg, i) => (
              <div
                key={i}
                style={{
                  alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '85%',
                  padding: '8px 12px',
                  borderRadius: 12,
                  fontSize: 13,
                  lineHeight: 1.5,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  background: msg.role === 'user' ? '#1976d2' : '#e8e8e8',
                  color: msg.role === 'user' ? '#fff' : '#333',
                }}
              >
                {msg.content || (msg.role === 'assistant' && isLoading ? '...' : '')}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>

          {/* AI Suggestion button */}
          {showSuggestionButton && (
            <div style={{ padding: '0 12px 8px 12px' }}>
              <button
                onClick={handleAISuggestion}
                disabled={isLoading}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  border: '1px solid #1976d2',
                  borderRadius: 6,
                  background: '#e3f2fd',
                  color: '#1976d2',
                  cursor: isLoading ? 'not-allowed' : 'pointer',
                  fontSize: 13,
                  fontWeight: 500,
                }}
              >
                {'\u2728'} 获取 AI 建议
              </button>
            </div>
          )}

          {/* Input area */}
          <div style={{
            display: 'flex',
            gap: 8,
            padding: '8px 12px 12px 12px',
            borderTop: '1px solid #eee',
          }}>
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              placeholder={isLoading ? 'AI 正在回复...' : '输入消息...'}
              style={{
                flex: 1,
                padding: '8px 12px',
                border: '1px solid #ddd',
                borderRadius: 6,
                fontSize: 13,
                outline: 'none',
              }}
            />
            <button
              onClick={handleSend}
              disabled={isLoading || !input.trim()}
              style={{
                padding: '8px 16px',
                border: 'none',
                borderRadius: 6,
                background: isLoading || !input.trim() ? '#ccc' : '#1976d2',
                color: '#fff',
                cursor: isLoading || !input.trim() ? 'not-allowed' : 'pointer',
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              发送
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
