'use client'

import { useEffect, useState } from 'react'

const configDefinitions = [
  {
    key: 'server_url',
    label: 'Server URL',
    description: 'The URL agents use to connect to this dashboard. Synced to mobile devices on login.',
    type: 'text' as const,
  },
  {
    key: 'sarvam_api_key',
    label: 'Sarvam AI API Key',
    description: 'Used for Hindi/Hinglish call transcription with speaker detection. Get a key at console.sarvam.ai',
    type: 'secret' as const,
  },
]

const SENTIMENT_KEYWORDS_KEY = 'sentiment_keywords'

export default function SettingsPage() {
  const [configs, setConfigs] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null)
  const [edited, setEdited] = useState<Record<string, string>>({})
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  // Sentiment keywords
  const [keywords, setKeywords] = useState('')
  const [keywordsOriginal, setKeywordsOriginal] = useState('')
  const [savingKeywords, setSavingKeywords] = useState(false)

  // Auto-dial config
  const [autoDialEnabled, setAutoDialEnabled] = useState(true)
  const [autoDialDelay, setAutoDialDelay] = useState(2)
  const [autoDialOriginal, setAutoDialOriginal] = useState({ enabled: true, delay: 2 })
  const [savingAutoDial, setSavingAutoDial] = useState(false)

  // WhatsApp templates
  const [templates, setTemplates] = useState<{ id: number; name: string; content: string }[]>([])
  const [loadingTemplates, setLoadingTemplates] = useState(true)
  const [editingTemplate, setEditingTemplate] = useState<{ id?: number; name: string; content: string } | null>(null)
  const [savingTemplate, setSavingTemplate] = useState(false)
  const [waStatus, setWaStatus] = useState<boolean | null>(null)

  useEffect(() => {
    loadConfigs()
    loadTemplates()
    loadWaStatus()
  }, [])

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), 3000)
      return () => clearTimeout(t)
    }
  }, [toast])

  const loadConfigs = async () => {
    try {
      const res = await fetch('/api/config')
      const data = await res.json()
      const config = data.config || {}
      setConfigs(config)
      const kw = config[SENTIMENT_KEYWORDS_KEY] || ''
      setKeywords(kw)
      setKeywordsOriginal(kw)
      // Auto-dial
      const adEnabled = config['auto_dial_enabled'] !== 'false'
      const adDelay = parseInt(config['auto_dial_delay'] || '2') || 2
      setAutoDialEnabled(adEnabled)
      setAutoDialDelay(adDelay)
      setAutoDialOriginal({ enabled: adEnabled, delay: adDelay })
    } catch {
      setToast({ message: 'Failed to load settings', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const saveKeywords = async () => {
    setSavingKeywords(true)
    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: SENTIMENT_KEYWORDS_KEY, value: keywords }),
      })
      if (res.ok) {
        setKeywordsOriginal(keywords)
        setConfigs(prev => ({ ...prev, [SENTIMENT_KEYWORDS_KEY]: keywords }))
        setToast({ message: 'Sentiment keywords saved', type: 'success' })
      } else {
        setToast({ message: 'Failed to save keywords', type: 'error' })
      }
    } catch {
      setToast({ message: 'Connection error', type: 'error' })
    } finally {
      setSavingKeywords(false)
    }
  }

  const saveAutoDial = async () => {
    setSavingAutoDial(true)
    try {
      await Promise.all([
        fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: 'auto_dial_enabled', value: String(autoDialEnabled) }),
        }),
        fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: 'auto_dial_delay', value: String(autoDialDelay) }),
        }),
      ])
      setAutoDialOriginal({ enabled: autoDialEnabled, delay: autoDialDelay })
      setConfigs(prev => ({ ...prev, auto_dial_enabled: String(autoDialEnabled), auto_dial_delay: String(autoDialDelay) }))
      setToast({ message: 'Auto-dial settings saved', type: 'success' })
    } catch {
      setToast({ message: 'Failed to save auto-dial settings', type: 'error' })
    } finally {
      setSavingAutoDial(false)
    }
  }

  const autoDialChanged = autoDialEnabled !== autoDialOriginal.enabled || autoDialDelay !== autoDialOriginal.delay

  const saveConfig = async (key: string) => {
    const value = edited[key] ?? configs[key] ?? ''
    setSaving(key)

    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value }),
      })

      if (res.ok) {
        setConfigs(prev => ({ ...prev, [key]: value }))
        setEdited(prev => {
          const next = { ...prev }
          delete next[key]
          return next
        })
        setToast({ message: 'Setting saved successfully', type: 'success' })
      } else {
        setToast({ message: 'Failed to save setting', type: 'error' })
      }
    } catch {
      setToast({ message: 'Connection error', type: 'error' })
    } finally {
      setSaving(null)
    }
  }

  const loadWaStatus = async () => {
    try {
      const res = await fetch('/api/whatsapp?action=status')
      const data = await res.json()
      setWaStatus(data.connected ?? false)
    } catch {
      setWaStatus(false)
    }
  }

  const loadTemplates = async () => {
    try {
      const res = await fetch('/api/whatsapp?action=templates')
      const data = await res.json()
      setTemplates(Array.isArray(data) ? data : [])
    } catch {
      // bridge may be down
    } finally {
      setLoadingTemplates(false)
    }
  }

  const saveTemplate = async () => {
    if (!editingTemplate) return
    setSavingTemplate(true)
    try {
      const isNew = !editingTemplate.id
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: isNew ? 'create-template' : 'update-template',
          ...(isNew ? {} : { id: editingTemplate.id }),
          name: editingTemplate.name,
          content: editingTemplate.content,
          created_by: 'admin',
        }),
      })
      if (res.ok) {
        setEditingTemplate(null)
        loadTemplates()
        setToast({ message: isNew ? 'Template created' : 'Template updated', type: 'success' })
      } else {
        setToast({ message: 'Failed to save template', type: 'error' })
      }
    } catch {
      setToast({ message: 'Connection error', type: 'error' })
    } finally {
      setSavingTemplate(false)
    }
  }

  const deleteTemplate = async (id: number) => {
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete-template', id }),
      })
      if (res.ok) {
        loadTemplates()
        setToast({ message: 'Template deleted', type: 'success' })
      }
    } catch {
      setToast({ message: 'Failed to delete template', type: 'error' })
    }
  }

  const hasChanges = (key: string) => {
    return edited[key] !== undefined && edited[key] !== (configs[key] ?? '')
  }

  const maskValue = (value: string) => {
    if (!value || value.length <= 8) return '••••••••••••'
    return value.slice(0, 4) + '••••••••' + value.slice(-4)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3 text-gray-400">
          <div className="w-5 h-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
          Loading settings...
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6 max-w-[800px]">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-medium shadow-lg transition-all ${
          toast.type === 'success'
            ? 'bg-green-50 text-green-700 border border-green-200'
            : 'bg-red-50 text-red-700 border border-red-200'
        }`}>
          {toast.type === 'success' ? (
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          )}
          {toast.message}
        </div>
      )}

      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-400 mt-0.5">Manage API keys and app configuration. Changes are synced to all agent devices on next login.</p>
      </div>

      {/* API Keys Section */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-purple-50 border border-purple-200 flex items-center justify-center">
              <svg className="w-4 h-4 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
              </svg>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-900">API Keys</h2>
              <p className="text-xs text-gray-400">Third-party service credentials used by the mobile app</p>
            </div>
          </div>
        </div>

        <div className="divide-y divide-gray-100">
          {configDefinitions.map((def) => {
            const currentValue = edited[def.key] ?? configs[def.key] ?? ''
            const isEditing = edited[def.key] !== undefined
            const isRevealed = revealed[def.key] ?? false
            const isSaving = saving === def.key
            const changed = hasChanges(def.key)

            return (
              <div key={def.key} className="px-5 py-4">
                <div className="flex items-start justify-between mb-1.5">
                  <div>
                    <label className="text-sm font-medium text-gray-900">{def.label}</label>
                    <p className="text-xs text-gray-400 mt-0.5 max-w-md">{def.description}</p>
                  </div>
                  {configs[def.key] && !isEditing && (
                    <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-green-50 text-green-700 border border-green-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                      Configured
                    </span>
                  )}
                  {!configs[def.key] && !isEditing && (
                    <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-orange-50 text-orange-600 border border-orange-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                      Not Set
                    </span>
                  )}
                </div>

                <div className="mt-3">
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="relative">
                        <input
                          type={def.type === 'secret' && !isRevealed ? 'password' : 'text'}
                          value={currentValue}
                          onChange={(e) => setEdited(prev => ({ ...prev, [def.key]: e.target.value }))}
                          placeholder={`Enter ${def.label.toLowerCase()}`}
                          className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30 transition-colors pr-10 font-mono"
                        />
                        {def.type === 'secret' && (
                          <button
                            onClick={() => setRevealed(prev => ({ ...prev, [def.key]: !prev[def.key] }))}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                          >
                            {isRevealed ? (
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                  d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                              </svg>
                            ) : (
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                  d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                  d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                              </svg>
                            )}
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => saveConfig(def.key)}
                          disabled={isSaving || !changed}
                          className="flex items-center gap-1.5 px-4 py-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-xs transition-all"
                        >
                          {isSaving ? (
                            <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          ) : (
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                          Save
                        </button>
                        <button
                          onClick={() => {
                            setEdited(prev => {
                              const next = { ...prev }
                              delete next[def.key]
                              return next
                            })
                            setRevealed(prev => ({ ...prev, [def.key]: false }))
                          }}
                          className="px-4 py-2 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-600 transition-all"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <div className="flex-1 bg-gray-50 border border-gray-100 rounded-xl px-3 py-2.5 text-sm text-gray-500 font-mono">
                        {configs[def.key] ? maskValue(configs[def.key]) : 'Not configured'}
                      </div>
                      <button
                        onClick={() => setEdited(prev => ({ ...prev, [def.key]: configs[def.key] ?? '' }))}
                        className="flex items-center gap-1.5 px-4 py-2.5 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl text-xs font-medium text-gray-600 hover:text-gray-900 transition-all shrink-0"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        Edit
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Auto-Dial Configuration */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center">
              <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Auto-Dial Settings</h2>
              <p className="text-xs text-gray-400">Configure automatic dialing behavior for agents in the mobile app</p>
            </div>
          </div>
        </div>

        <div className="px-5 py-4 space-y-4">
          {/* Enable/Disable toggle */}
          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm font-medium text-gray-900">Enable Auto-Dial</label>
              <p className="text-xs text-gray-400 mt-0.5">Allow agents to use the auto-dial feature</p>
            </div>
            <button
              onClick={() => setAutoDialEnabled(!autoDialEnabled)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                autoDialEnabled ? 'bg-green-500' : 'bg-gray-300'
              }`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform shadow-sm ${
                autoDialEnabled ? 'translate-x-6' : 'translate-x-1'
              }`} />
            </button>
          </div>

          {/* Delay between calls */}
          <div>
            <label className="text-sm font-medium text-gray-900 block mb-1">Delay Between Calls</label>
            <p className="text-xs text-gray-400 mb-2">Seconds to wait after feedback before dialing the next number</p>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={30}
                value={autoDialDelay}
                onChange={(e) => setAutoDialDelay(parseInt(e.target.value))}
                className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-green-500"
              />
              <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 min-w-[80px]">
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={autoDialDelay}
                  onChange={(e) => {
                    const v = parseInt(e.target.value)
                    if (v >= 1 && v <= 60) setAutoDialDelay(v)
                  }}
                  className="w-10 bg-transparent text-sm text-gray-900 text-center focus:outline-none"
                />
                <span className="text-xs text-gray-400">sec</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={saveAutoDial}
              disabled={savingAutoDial || !autoDialChanged}
              className="flex items-center gap-1.5 px-4 py-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-xs transition-all"
            >
              {savingAutoDial ? (
                <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              )}
              Save Auto-Dial Settings
            </button>
            {autoDialChanged && (
              <button
                onClick={() => {
                  setAutoDialEnabled(autoDialOriginal.enabled)
                  setAutoDialDelay(autoDialOriginal.delay)
                }}
                className="px-4 py-2 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-600 transition-all"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sentiment Analysis Keywords */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center">
              <svg className="w-4 h-4 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Sentiment Analysis Keywords</h2>
              <p className="text-xs text-gray-400">Industry-specific keywords to improve call sentiment analysis accuracy</p>
            </div>
          </div>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Positive Signals</label>
            <p className="text-xs text-gray-400 mb-2">Keywords that indicate buyer interest or positive intent (comma-separated)</p>
            <textarea
              value={(keywords ? (() => { try { return JSON.parse(keywords).positive || '' } catch { return '' } })() : '')}
              onChange={(e) => {
                const parsed = (() => { try { return JSON.parse(keywords) } catch { return {} } })()
                setKeywords(JSON.stringify({ ...parsed, positive: e.target.value }))
              }}
              placeholder="e.g. interested, pricing, demo, trial, upgrade, purchase, subscription, onboard"
              rows={2}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30 transition-colors resize-none"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Negative Signals</label>
            <p className="text-xs text-gray-400 mb-2">Keywords that indicate rejection or negative sentiment (comma-separated)</p>
            <textarea
              value={(keywords ? (() => { try { return JSON.parse(keywords).negative || '' } catch { return '' } })() : '')}
              onChange={(e) => {
                const parsed = (() => { try { return JSON.parse(keywords) } catch { return {} } })()
                setKeywords(JSON.stringify({ ...parsed, negative: e.target.value }))
              }}
              placeholder="e.g. expensive, not interested, already using, cancel, complaint, refund, competitor"
              rows={2}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30 transition-colors resize-none"
            />
          </div>

          <div>
            <label className="text-sm font-medium text-gray-700 block mb-1">Industry / Product Terms</label>
            <p className="text-xs text-gray-400 mb-2">Domain-specific terms the AI should understand in context (comma-separated)</p>
            <textarea
              value={(keywords ? (() => { try { return JSON.parse(keywords).industry || '' } catch { return '' } })() : '')}
              onChange={(e) => {
                const parsed = (() => { try { return JSON.parse(keywords) } catch { return {} } })()
                setKeywords(JSON.stringify({ ...parsed, industry: e.target.value }))
              }}
              placeholder="e.g. BillingFast, GST billing, POS, inventory, barcode scanner, thermal printer"
              rows={2}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30 transition-colors resize-none"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={saveKeywords}
              disabled={savingKeywords || keywords === keywordsOriginal}
              className="flex items-center gap-1.5 px-4 py-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-xs transition-all"
            >
              {savingKeywords ? (
                <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              )}
              Save Keywords
            </button>
            {keywords !== keywordsOriginal && (
              <button
                onClick={() => setKeywords(keywordsOriginal)}
                className="px-4 py-2 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-600 transition-all"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>

      {/* WhatsApp Templates */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-green-50 border border-green-200 flex items-center justify-center">
                <svg className="w-4 h-4 text-green-600" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                  <path d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.832-1.438A9.955 9.955 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18a7.96 7.96 0 01-4.11-1.14L4 20l1.14-3.89A7.96 7.96 0 014 12c0-4.411 3.589-8 8-8s8 3.589 8 8-3.589 8-8 8z"/>
                </svg>
              </div>
              <div>
                <h2 className="text-sm font-semibold text-gray-900">WhatsApp Message Templates</h2>
                <p className="text-xs text-gray-400">Pre-written messages agents can send after calls</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${
                waStatus === true
                  ? 'bg-green-50 text-green-700 border border-green-200'
                  : waStatus === false
                  ? 'bg-red-50 text-red-600 border border-red-200'
                  : 'bg-gray-50 text-gray-400 border border-gray-200'
              }`}>
                <span className={`w-1.5 h-1.5 rounded-full ${waStatus === true ? 'bg-green-500' : waStatus === false ? 'bg-red-400' : 'bg-gray-300'}`} />
                {waStatus === true ? 'Connected' : waStatus === false ? 'Disconnected' : 'Checking...'}
              </span>
            </div>
          </div>
        </div>

        <div className="px-5 py-4 space-y-3">
          {loadingTemplates ? (
            <div className="flex items-center gap-2 text-gray-400 text-sm py-4 justify-center">
              <div className="w-4 h-4 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
              Loading templates...
            </div>
          ) : (
            <>
              {templates.map((t) => (
                <div key={t.id} className="flex items-start gap-3 bg-gray-50 rounded-xl px-4 py-3 border border-gray-100">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-gray-900">{t.name}</div>
                    <div className="text-xs text-gray-500 mt-1 whitespace-pre-wrap line-clamp-3">{t.content}</div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => setEditingTemplate({ id: t.id, name: t.name, content: t.content })}
                      className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Edit"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                    <button
                      onClick={() => { if (confirm('Delete this template?')) deleteTemplate(t.id) }}
                      className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Delete"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}

              {templates.length === 0 && !editingTemplate && (
                <div className="text-center py-6 text-gray-400 text-sm">
                  No templates yet. Create one to get started.
                </div>
              )}

              {editingTemplate ? (
                <div className="bg-white rounded-xl border border-green-200 p-4 space-y-3">
                  <input
                    type="text"
                    value={editingTemplate.name}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                    placeholder="Template name (e.g. Follow-up, Pricing, Welcome)"
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30"
                  />
                  <textarea
                    value={editingTemplate.content}
                    onChange={(e) => setEditingTemplate({ ...editingTemplate, content: e.target.value })}
                    placeholder={"Write template message...\n\nYou can include:\n- Text with line breaks\n- Links (https://...)\n- Emojis\n\nUse {name} for contact name, {agent} for agent name"}
                    rows={5}
                    className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30 resize-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      onClick={saveTemplate}
                      disabled={savingTemplate || !editingTemplate.name.trim() || !editingTemplate.content.trim()}
                      className="flex items-center gap-1.5 px-4 py-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-xl text-xs transition-all"
                    >
                      {savingTemplate ? (
                        <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                      {editingTemplate.id ? 'Update' : 'Create'}
                    </button>
                    <button
                      onClick={() => setEditingTemplate(null)}
                      className="px-4 py-2 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl text-xs text-gray-600 transition-all"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setEditingTemplate({ name: '', content: '' })}
                  className="flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-gray-50 border border-dashed border-gray-300 rounded-xl text-xs font-medium text-gray-500 hover:text-green-600 hover:border-green-300 transition-all w-full justify-center"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Add Template
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Info Card */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5">
        <div className="flex gap-3">
          <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-blue-900">How settings sync works</h3>
            <p className="text-xs text-blue-700 mt-1 leading-relaxed">
              Settings configured here are automatically sent to agent devices when they log in.
              Agents already logged in will receive updated settings on their next sync.
              API keys are stored securely and never displayed in the mobile app.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
