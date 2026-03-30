'use client'

import { useEffect, useState } from 'react'

interface Agent {
  id: string
  name: string
  phone: string | null
  email: string | null
  active: boolean
  simSlot: number
  liveStatus: string
  lastActiveAt: string | null
  createdAt: string
  stats: {
    totalCalls: number
    totalDuration: number
    hotLeads: number
    warmLeads: number
    todayCalls: number
  }
}

const statusConfig = {
  on_call: {
    label: 'On Call',
    dotClass: 'bg-green-500 animate-pulse',
    badgeClass: 'bg-green-50 text-green-700 border border-green-200',
  },
  idle: {
    label: 'Idle',
    dotClass: 'bg-orange-400',
    badgeClass: 'bg-orange-50 text-orange-700 border border-orange-200',
  },
  offline: {
    label: 'Offline',
    dotClass: 'bg-gray-400',
    badgeClass: 'bg-gray-100 text-gray-500',
  },
}

function getStatus(key: string) {
  return statusConfig[key as keyof typeof statusConfig] || statusConfig.offline
}

export default function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const loadAgents = () => {
    setLoading(true)
    fetch('/api/agents')
      .then((r) => r.json())
      .then(setAgents)
      .catch(() => {})
      .finally(() => setLoading(false))
  }

  useEffect(() => { loadAgents() }, [])

  const createAgent = async () => {
    if (!name.trim()) { setError('Name is required'); return }
    if (!password.trim()) { setError('Password is required'); return }
    setError('')
    setSubmitting(true)

    const res = await fetch('/api/agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: name.trim(),
        phone: phone.trim() || null,
        password: password.trim(),
      }),
    })

    setSubmitting(false)
    if (res.ok) {
      setName('')
      setPhone('')
      setPassword('')
      setShowForm(false)
      loadAgents()
    } else {
      const data = await res.json()
      setError(data.error || 'Failed to create agent')
    }
  }

  const deleteAgent = async (id: string, agentName: string) => {
    if (!confirm(`Delete agent "${agentName}"? This cannot be undone.`)) return
    setDeletingId(id)
    await fetch(`/api/agents?id=${id}`, { method: 'DELETE' })
    setDeletingId(null)
    loadAgents()
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3 text-gray-400">
          <div className="w-5 h-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
          Loading agents...
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6 max-w-[1400px]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Agents</h1>
          <p className="text-sm text-gray-400 mt-0.5">{agents.length} agent{agents.length !== 1 ? 's' : ''} configured</p>
        </div>
        <button
          onClick={() => { setShowForm(!showForm); setError('') }}
          className="flex items-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-500 text-white font-semibold rounded-xl text-sm transition-all duration-200"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
          </svg>
          Add Agent
        </button>
      </div>

      {/* Add Agent Form */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <svg className="w-4 h-4 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
            </svg>
            New Agent
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">
                Name <span className="text-red-500">*</span>
              </label>
              <input
                placeholder="Agent name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">
                Mobile Number
              </label>
              <input
                placeholder="Phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30 transition-colors"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-500 mb-1.5">
                Password <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                placeholder="Agent password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30 transition-colors"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5 mb-4">
              <svg className="w-4 h-4 text-red-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span className="text-red-600 text-xs">{error}</span>
            </div>
          )}

          <div className="flex gap-2.5">
            <button
              onClick={createAgent}
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-2 bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white font-semibold rounded-xl text-sm transition-all"
            >
              {submitting ? (
                <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              )}
              Save Agent
            </button>
            <button
              onClick={() => { setShowForm(false); setError('') }}
              className="px-5 py-2 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-600 transition-all"
            >
              Cancel
            </button>
          </div>

          <p className="text-xs text-gray-400 mt-3 flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Agents log in to the Android app using their name and password.
          </p>
        </div>
      )}

      {/* Agent Cards */}
      {agents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-gray-400 gap-3">
          <div className="w-14 h-14 rounded-2xl bg-gray-100 flex items-center justify-center">
            <svg className="w-7 h-7 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <div className="text-center">
            <p className="font-medium text-gray-500">No agents yet</p>
            <p className="text-sm mt-1">Add your first agent to get started</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {agents.map((agent) => {
            const status = getStatus(agent.liveStatus)
            return (
              <div key={agent.id} className="bg-white rounded-2xl border border-gray-200 p-5 hover:border-gray-300 transition-colors shadow-sm">
                {/* Card Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center text-base font-bold text-green-700">
                        {agent.name.charAt(0).toUpperCase()}
                      </div>
                      <span className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-white ${status.dotClass}`} />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 text-sm">{agent.name}</h3>
                      {agent.phone && (
                        <p className="text-xs text-gray-400 font-mono mt-0.5">{agent.phone}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${status.badgeClass}`}>
                      {status.label}
                    </span>
                    <button
                      onClick={() => deleteAgent(agent.id, agent.name)}
                      disabled={deletingId === agent.id}
                      className="w-7 h-7 rounded-lg bg-gray-50 hover:bg-red-50 hover:text-red-500 flex items-center justify-center text-gray-400 transition-all border border-transparent hover:border-red-200"
                      title="Delete agent"
                    >
                      {deletingId === agent.id ? (
                        <div className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-2 gap-2 mb-3">
                  <StatMini label="Total Calls" value={agent.stats.totalCalls} />
                  <StatMini label="Today" value={agent.stats.todayCalls} />
                  <StatMiniColored label="Hot Leads" value={agent.stats.hotLeads} color="red" />
                  <StatMiniColored label="Warm Leads" value={agent.stats.warmLeads} color="orange" />
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                  <span className="text-[11px] text-gray-400">
                    Talk time: {Math.floor(agent.stats.totalDuration / 60)}m
                  </span>
                  {agent.lastActiveAt && (
                    <span className="text-[11px] text-gray-400">
                      Active {formatTimeAgo(agent.lastActiveAt)}
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function StatMini({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-gray-50 rounded-xl p-2.5 border border-gray-100">
      <div className="text-[10px] text-gray-400 mb-0.5">{label}</div>
      <div className="text-base font-bold text-gray-900">{value}</div>
    </div>
  )
}

function StatMiniColored({ label, value, color }: { label: string; value: number; color: string }) {
  const cls = color === 'red'
    ? 'bg-red-50 border-red-100 text-red-700'
    : 'bg-orange-50 border-orange-100 text-orange-700'
  const labelCls = color === 'red' ? 'text-red-400' : 'text-orange-400'
  return (
    <div className={`${cls} rounded-xl p-2.5 border`}>
      <div className={`text-[10px] mb-0.5 ${labelCls}`}>{label}</div>
      <div className="text-base font-bold">{value}</div>
    </div>
  )
}

function formatTimeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}
