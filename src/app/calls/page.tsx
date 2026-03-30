'use client'

import { useAuth } from '@/components/AuthProvider'
import { useEffect, useState, useCallback } from 'react'

interface Call {
  id: string
  phoneNumber: string
  contactName: string | null
  duration: number
  direction: string
  leadScore: string | null
  summary: string | null
  transcription: string | null
  sentiment: Record<string, unknown> | null
  recordingUrl: string | null
  status: string
  callStatus: string | null
  followedUp: boolean
  comment: string | null
  rating: number | null
  shopType: string | null
  interested: string | null
  calledAt: string
  agent: { id: string; name: string }
}

interface Agent {
  id: string
  name: string
}

export default function CallsPage() {
  const { isAgent, agentId } = useAuth()
  const [calls, setCalls] = useState<Call[]>([])
  const [agents, setAgents] = useState<Agent[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [selectedCall, setSelectedCall] = useState<Call | null>(null)
  const [transcribing, setTranscribing] = useState<string | null>(null)

  // Filters
  const [agentFilter, setAgentFilter] = useState('')
  const [leadFilter, setLeadFilter] = useState('')
  const [page, setPage] = useState(1)

  const loadCalls = useCallback(() => {
    const params = new URLSearchParams()
    if (isAgent && agentId) params.set('agentId', agentId)
    else if (agentFilter) params.set('agentId', agentFilter)
    if (leadFilter) params.set('leadScore', leadFilter)
    params.set('page', page.toString())
    params.set('limit', '30')

    fetch(`/api/calls?${params}`)
      .then((r) => r.json())
      .then((d) => {
        setCalls(d.calls)
        setTotal(d.total)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [agentFilter, leadFilter, page, isAgent, agentId])

  useEffect(() => {
    fetch('/api/agents').then((r) => r.json()).then(setAgents).catch(() => {})
  }, [])

  useEffect(() => { loadCalls() }, [loadCalls])

  const transcribeCall = async (callId: string) => {
    setTranscribing(callId)
    try {
      await fetch('/api/calls/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callId }),
      })
      loadCalls()
    } catch {
      // ignore
    }
    setTranscribing(null)
  }

  const fmt = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3 text-gray-400">
          <div className="w-5 h-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
          Loading calls...
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6 max-w-[1400px]">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Call Logs</h1>
          <p className="text-sm text-gray-400 mt-0.5">{total} calls total</p>
        </div>
        <button
          onClick={loadCalls}
          className="flex items-center gap-2 px-3 py-2 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-600 transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 items-center">
        <select
          value={agentFilter}
          onChange={(e) => { setAgentFilter(e.target.value); setPage(1) }}
          className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30"
        >
          <option value="">All Agents</option>
          {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
        <select
          value={leadFilter}
          onChange={(e) => { setLeadFilter(e.target.value); setPage(1) }}
          className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30"
        >
          <option value="">All Leads</option>
          <option value="hot">Hot</option>
          <option value="warm">Warm</option>
          <option value="cold">Cold</option>
        </select>
      </div>

      {/* Call List */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
        {calls.length === 0 ? (
          <div className="p-10 text-center text-gray-400 text-sm">No calls found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-gray-400 text-xs">
                  <th className="text-left px-4 py-3 font-medium">Agent</th>
                  <th className="text-left px-4 py-3 font-medium">Phone</th>
                  <th className="text-left px-4 py-3 font-medium">Contact</th>
                  <th className="text-right px-4 py-3 font-medium">Duration</th>
                  <th className="text-center px-4 py-3 font-medium">Call Status</th>
                  <th className="text-center px-4 py-3 font-medium">Interested</th>
                  <th className="text-center px-4 py-3 font-medium">Shop</th>
                  <th className="text-center px-4 py-3 font-medium">Rating</th>
                  <th className="text-center px-4 py-3 font-medium">AI</th>
                  <th className="text-right px-4 py-3 font-medium">Time</th>
                  <th className="text-center px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {calls.map((call) => (
                  <tr
                    key={call.id}
                    className="border-b border-gray-50 hover:bg-gray-50/50 cursor-pointer transition-colors last:border-0"
                    onClick={() => setSelectedCall(call)}
                  >
                    <td className="px-4 py-3 font-medium text-gray-900">{call.agent.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-500">{call.phoneNumber}</td>
                    <td className="px-4 py-3 text-gray-400">{call.contactName || '—'}</td>
                    <td className="px-4 py-3 text-right text-gray-500 tabular-nums">{fmt(call.duration)}</td>
                    <td className="px-4 py-3 text-center">{callStatusBadge(call.callStatus)}</td>
                    <td className="px-4 py-3 text-center">{interestedBadge(call.interested)}</td>
                    <td className="px-4 py-3 text-center text-xs text-gray-400">{call.shopType || '—'}</td>
                    <td className="px-4 py-3 text-center text-amber-500">{call.rating ? '★'.repeat(call.rating) + '☆'.repeat(5 - call.rating) : '—'}</td>
                    <td className="px-4 py-3 text-center">{statusBadge(call.status)}</td>
                    <td className="px-4 py-3 text-right text-gray-400 text-xs whitespace-nowrap tabular-nums">
                      {new Date(call.calledAt).toLocaleString('en-IN', { timeZone: 'UTC' })}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {call.status === 'pending' && (
                        <button
                          onClick={(e) => { e.stopPropagation(); transcribeCall(call.id) }}
                          disabled={transcribing === call.id}
                          className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 rounded-lg text-xs font-medium disabled:opacity-50 transition-colors"
                        >
                          {transcribing === call.id ? 'Processing...' : 'Transcribe'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {total > 30 && (
        <div className="flex justify-center gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-sm text-gray-600 disabled:opacity-30 hover:bg-gray-50 transition-colors"
          >
            Prev
          </button>
          <span className="px-3 py-1.5 text-sm text-gray-400">Page {page}</span>
          <button
            disabled={page * 30 >= total}
            onClick={() => setPage(page + 1)}
            className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-sm text-gray-600 disabled:opacity-30 hover:bg-gray-50 transition-colors"
          >
            Next
          </button>
        </div>
      )}

      {/* Call Detail Modal */}
      {selectedCall && (
        <CallDetailModal call={selectedCall} onClose={() => setSelectedCall(null)} />
      )}
    </div>
  )
}

function CallDetailModal({ call, onClose }: { call: Call; onClose: () => void }) {
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [localCall, setLocalCall] = useState(call)

  const sentiment = localCall.sentiment as {
    agent?: { summary: string; sentiment: string; intent: string; leadScore: string; keySignals: string[] }
    customer?: { summary: string; sentiment: string; intent: string; leadScore: string; keySignals: string[] }
    diarizedEntries?: { transcript: string; speakerId: string; startTime: number; endTime: number }[]
  } | null

  const handleTranscribe = async () => {
    setIsTranscribing(true)
    try {
      const res = await fetch('/api/calls/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ callId: localCall.id }),
      })
      if (res.ok) {
        const updated = await res.json()
        setLocalCall((prev) => ({ ...prev, ...updated }))
      }
    } catch {
      // ignore
    }
    setIsTranscribing(false)
  }

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xl max-w-2xl w-full max-h-[85vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{localCall.phoneNumber}</h2>
            <p className="text-sm text-gray-400">{localCall.agent.name} &bull; {new Date(localCall.calledAt).toLocaleString('en-IN', { timeZone: 'UTC' })}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Audio Player */}
          {localCall.recordingUrl && (
            <div className="bg-gray-50 rounded-xl border border-gray-200 p-4">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-semibold text-gray-900">Recording</h3>
                {(localCall.status === 'pending' || localCall.status === 'failed') && (
                  <button
                    onClick={handleTranscribe}
                    disabled={isTranscribing}
                    className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 rounded-lg text-xs font-medium disabled:opacity-50 flex items-center gap-1.5 transition-colors"
                  >
                    {isTranscribing ? (
                      <>
                        <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                        Transcribing...
                      </>
                    ) : (
                      'Transcribe'
                    )}
                  </button>
                )}
                {localCall.status === 'transcribing' && (
                  <span className="px-3 py-1.5 bg-yellow-50 text-yellow-700 border border-yellow-200 rounded-lg text-xs font-medium">Processing...</span>
                )}
              </div>
              <audio controls className="w-full" preload="none">
                <source src={localCall.recordingUrl} type="audio/mp4" />
                Your browser does not support the audio element.
              </audio>
            </div>
          )}

          {/* Transcribe button when no recording URL */}
          {!localCall.recordingUrl && (localCall.status === 'pending' || localCall.status === 'failed') && (
            <button
              onClick={handleTranscribe}
              disabled={isTranscribing}
              className="w-full px-3 py-2.5 bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 rounded-xl text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
            >
              {isTranscribing ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
                  Transcribing...
                </>
              ) : (
                'Transcribe Call'
              )}
            </button>
          )}

          {/* Agent Feedback */}
          <div className="flex flex-wrap gap-2">
            {localCall.callStatus && callStatusBadge(localCall.callStatus)}
            {localCall.interested && interestedBadge(localCall.interested)}
            {localCall.shopType && <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200">{localCall.shopType}</span>}
            {localCall.followedUp && <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-50 text-yellow-700 border border-yellow-200">Follow-up</span>}
            {localCall.leadScore && localCall.leadScore !== 'neutral' && leadBadge(localCall.leadScore)}
            {statusBadge(localCall.status)}
          </div>

          {/* Rating */}
          {localCall.rating && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400">Rating:</span>
              <span className="text-amber-500 tracking-wider">{'★'.repeat(localCall.rating)}{'☆'.repeat(5 - localCall.rating)}</span>
            </div>
          )}

          {/* Agent Comment */}
          {localCall.comment && (
            <div className="bg-gray-50 rounded-xl border border-gray-200 p-3">
              <div className="text-xs text-gray-400 mb-1">Agent Notes</div>
              <p className="text-sm text-gray-700">{localCall.comment}</p>
            </div>
          )}

          {/* AI Summary */}
          {localCall.summary && (
            <div className="bg-gray-50 rounded-xl border border-gray-200 p-3">
              <div className="text-xs text-gray-400 mb-1">AI Summary</div>
              <p className="text-sm text-gray-700">{localCall.summary}</p>
            </div>
          )}

          {/* Sentiment Cards */}
          {sentiment?.agent && (
            <SentimentCard label="Agent" data={sentiment.agent} color="blue" />
          )}
          {sentiment?.customer && (
            <SentimentCard label="Customer" data={sentiment.customer} color="purple" />
          )}

          {/* Transcript */}
          {sentiment?.diarizedEntries && sentiment.diarizedEntries.length > 0 ? (
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-2">Transcript</h3>
              <div className="space-y-2 max-h-64 overflow-auto">
                {sentiment.diarizedEntries.map((entry, i) => {
                  const isAgent = entry.speakerId === '0'
                  return (
                    <div key={i} className={`flex ${isAgent ? 'justify-start' : 'justify-end'}`}>
                      <div className={`max-w-[80%] rounded-xl p-2.5 text-xs ${
                        isAgent ? 'bg-blue-50 text-blue-800 border border-blue-100' : 'bg-purple-50 text-purple-800 border border-purple-100'
                      }`}>
                        <span className="font-semibold opacity-60 text-[10px]">
                          {isAgent ? 'Agent' : 'Customer'}
                        </span>
                        <p className="mt-0.5">{entry.transcript}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : localCall.transcription ? (
            <div>
              <h3 className="text-sm font-semibold text-gray-900 mb-2">Transcript</h3>
              <div className="bg-gray-50 rounded-xl border border-gray-200 p-3 text-sm text-gray-700 whitespace-pre-wrap max-h-64 overflow-auto">
                {localCall.transcription}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

function SentimentCard({
  label, data, color,
}: {
  label: string
  data: { summary: string; sentiment: string; intent: string; leadScore: string; keySignals: string[] }
  color: string
}) {
  const bgCls = color === 'blue' ? 'bg-blue-50 border-blue-200' : 'bg-purple-50 border-purple-200'
  const textCls = color === 'blue' ? 'text-blue-700' : 'text-purple-700'
  return (
    <div className={`rounded-xl border p-3 ${bgCls}`}>
      <div className="flex items-center justify-between mb-2">
        <span className={`text-xs font-semibold uppercase tracking-wide ${textCls}`}>{label}</span>
        <span className="text-xs text-gray-500">{data.sentiment} &bull; {data.intent}</span>
      </div>
      {data.summary && <p className="text-sm text-gray-700 mb-2">{data.summary}</p>}
      {data.keySignals?.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {data.keySignals.map((s, i) => (
            <span key={i} className="px-2 py-0.5 bg-white/80 border border-gray-200 rounded text-xs text-gray-600">{s}</span>
          ))}
        </div>
      )}
    </div>
  )
}

function leadBadge(score: string | null) {
  if (!score || score === 'neutral') return <span className="text-gray-300">—</span>
  const map: Record<string, string> = { hot: 'Hot', warm: 'Warm', cold: 'Cold' }
  const cls: Record<string, string> = {
    hot: 'bg-red-50 text-red-600 border border-red-200',
    warm: 'bg-orange-50 text-orange-600 border border-orange-200',
    cold: 'bg-blue-50 text-blue-600 border border-blue-200',
  }
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${cls[score] || ''}`}>{map[score] || score}</span>
}

function statusBadge(status: string) {
  const map: Record<string, { label: string; cls: string }> = {
    pending: { label: 'Pending', cls: 'bg-gray-100 text-gray-500' },
    transcribing: { label: 'Processing', cls: 'bg-yellow-50 text-yellow-600 border border-yellow-200' },
    completed: { label: 'Done', cls: 'bg-green-50 text-green-600 border border-green-200' },
    failed: { label: 'Failed', cls: 'bg-red-50 text-red-600 border border-red-200' },
  }
  const s = map[status] || map.pending
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.cls}`}>{s.label}</span>
}

function callStatusBadge(callStatus: string | null) {
  if (!callStatus) return <span className="text-gray-300">—</span>
  const cls: Record<string, string> = {
    'Not Interested': 'bg-red-50 text-red-600 border border-red-200',
    'Unreachable': 'bg-red-50 text-red-500 border border-red-200',
    'Spoke will try app': 'bg-blue-50 text-blue-600 border border-blue-200',
    'Busy, Followup': 'bg-orange-50 text-orange-600 border border-orange-200',
    'Really Interested': 'bg-green-50 text-green-600 border border-green-200',
    'Cut after KF mentioned': 'bg-gray-100 text-gray-600 border border-gray-200',
    'DND': 'bg-purple-50 text-purple-600 border border-purple-200',
    'Already user': 'bg-purple-50 text-purple-500 border border-purple-200',
    'Cuts the call': 'bg-yellow-50 text-yellow-600 border border-yellow-200',
    'Interested': 'bg-amber-50 text-amber-600 border border-amber-200',
    'Language issue': 'bg-green-50 text-green-700 border border-green-200',
    "Didn't pick": 'bg-gray-100 text-gray-500 border border-gray-200',
  }
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${cls[callStatus] || 'bg-gray-100 text-gray-500 border border-gray-200'}`}>{callStatus}</span>
}

function interestedBadge(interested: string | null) {
  if (!interested) return <span className="text-gray-300">—</span>
  const cls: Record<string, string> = {
    'Lite': 'bg-green-50 text-green-600 border border-green-200',
    'Premium': 'bg-orange-50 text-orange-600 border border-orange-200',
    'Ultra': 'bg-purple-50 text-purple-600 border border-purple-200',
  }
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${cls[interested] || 'bg-gray-100 text-gray-500'}`}>{interested}</span>
}
