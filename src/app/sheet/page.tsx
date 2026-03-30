'use client'

import { useAuth } from '@/components/AuthProvider'
import { useCallback, useEffect, useRef, useState } from 'react'

// ─── Dropdown options ──────────────────────────────
const CALL_STATUS_OPTIONS = [
  '', 'Not Interested', 'Unreachable', 'Really Interested',
  'Spoke will try app', 'Call Back Later', 'Wrong Number', "Didn't pick",
]
const INTERESTED_OPTIONS = ['', 'Lite', 'Premium', 'Ultra']
const SHOP_TYPE_OPTIONS = ['', 'kirana', 'clothing', 'shoe', 'stationary', 'bakery', 'cosmetics', 'electronics', 'medical', 'other']
const LEAD_SCORE_OPTIONS = ['', 'hot', 'warm', 'cold']
const RATING_OPTIONS = ['', '1', '2', '3', '4', '5']

interface Call {
  id: string
  phoneNumber: string
  contactName: string | null
  duration: number
  direction: string
  callStatus: string | null
  interested: string | null
  shopType: string | null
  leadScore: string | null
  rating: number | null
  comment: string | null
  followedUp: boolean
  followUpDate: string | null
  calledAt: string
  recordingUrl: string | null
  status: string
  summary: string | null
  agent: { id: string; name: string }
}

type EditableField = 'contactName' | 'callStatus' | 'interested' | 'shopType' | 'leadScore' | 'rating' | 'comment' | 'followedUp' | 'followUpDate'
type SortField = 'calledAt' | 'duration' | 'phoneNumber' | 'contactName' | 'callStatus' | 'interested' | 'shopType' | 'leadScore' | 'rating'

interface EditingCell {
  callId: string
  field: EditableField
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatMonthLabel(ym: string) {
  const [y, m] = ym.split('-')
  return `${MONTH_NAMES[parseInt(m) - 1]} ${y}`
}

interface SheetEdit {
  id: string
  callId: string
  field: string
  oldValue: string | null
  newValue: string | null
  editedBy: string
  createdAt: string
  phoneNumber: string
  contactName: string | null
}

const FIELD_LABELS: Record<string, string> = {
  contactName: 'Name', callStatus: 'Status', interested: 'Interested',
  shopType: 'Shop Type', leadScore: 'Lead', rating: 'Rating',
  comment: 'Comment', followedUp: 'Follow Up', followUpDate: 'Follow Up Date',
}

export default function SheetPage() {
  const { isAdmin, isAgent, agentId, agentName } = useAuth()
  const [calls, setCalls] = useState<Call[]>([])
  const [agents, setAgents] = useState<{ id: string; name: string }[]>([])
  const [months, setMonths] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [filterAgent, setFilterAgent] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [selectedMonth, setSelectedMonth] = useState('') // '' = all
  const [sortBy, setSortBy] = useState<SortField>('calledAt')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [saving, setSaving] = useState<string | null>(null)
  const [editing, setEditing] = useState<EditingCell | null>(null)
  const [editValue, setEditValue] = useState<string>('')
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)
  const limit = 50

  // ─── History panel (admin only) ──────────────────
  const [showHistory, setShowHistory] = useState(false)
  const [historyEdits, setHistoryEdits] = useState<SheetEdit[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyPage, setHistoryPage] = useState(1)
  const [historyTotal, setHistoryTotal] = useState(0)

  const fetchCalls = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({
      page: String(page), limit: String(limit),
      sortBy, sortDir,
    })
    if (search) params.set('search', search)
    if (isAgent && agentId) {
      params.set('agentId', agentId)
    } else if (filterAgent) {
      params.set('agentId', filterAgent)
    }
    if (filterStatus) params.set('leadScore', filterStatus)
    if (selectedMonth) params.set('month', selectedMonth)

    try {
      const res = await fetch(`/api/calls?${params}`)
      const data = await res.json()
      setCalls(data.calls || [])
      setTotal(data.total || 0)
      if (data.agents) setAgents(data.agents)
      if (data.months) setMonths(data.months)
    } catch {
      // ignore
    }
    setLoading(false)
  }, [page, search, filterAgent, filterStatus, selectedMonth, sortBy, sortDir, isAgent, agentId])

  useEffect(() => { fetchCalls() }, [fetchCalls])

  useEffect(() => {
    if (editing && inputRef.current) inputRef.current.focus()
  }, [editing])

  // ─── History fetch ──────────────────────────
  const fetchHistory = useCallback(async () => {
    if (!isAdmin) return
    setHistoryLoading(true)
    try {
      const res = await fetch(`/api/sheet-history?page=${historyPage}&limit=30&days=30`)
      const data = await res.json()
      setHistoryEdits(data.edits || [])
      setHistoryTotal(data.total || 0)
    } catch { /* ignore */ }
    setHistoryLoading(false)
  }, [historyPage, isAdmin])

  useEffect(() => {
    if (showHistory) fetchHistory()
  }, [showHistory, fetchHistory])

  // ─── Sorting ──────────────────────────────
  const handleSort = (field: SortField) => {
    if (sortBy === field) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(field)
      setSortDir('desc')
    }
    setPage(1)
  }

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortBy !== field) {
      return (
        <svg className="w-3 h-3 text-gray-300 ml-0.5 inline" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
        </svg>
      )
    }
    return sortDir === 'asc' ? (
      <svg className="w-3 h-3 text-green-600 ml-0.5 inline" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
      </svg>
    ) : (
      <svg className="w-3 h-3 text-green-600 ml-0.5 inline" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
      </svg>
    )
  }

  const thSortable = 'px-3 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider cursor-pointer hover:text-green-600 select-none border border-gray-200'

  // ─── Cell editing ──────────────────────────
  const startEdit = (call: Call, field: EditableField) => {
    const val = call[field]
    setEditing({ callId: call.id, field })
    setEditValue(val === null || val === undefined ? '' : String(val))
  }

  const cancelEdit = () => {
    setEditing(null)
    setEditValue('')
  }

  const saveEdit = async (callId: string, field: EditableField, value: string) => {
    const key = `${callId}:${field}`
    setSaving(key)
    setEditing(null)

    try {
      const res = await fetch('/api/calls/update', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          callId, field,
          value: field === 'followedUp' ? value === 'true' : value,
          editedBy: isAdmin ? 'admin' : (agentName || 'unknown'),
          editedById: isAgent ? agentId : null,
        }),
      })
      if (res.ok) {
        setCalls(prev => prev.map(c => {
          if (c.id !== callId) return c
          let castValue: string | number | boolean | null = value
          if (field === 'rating') castValue = value ? parseInt(value) : null
          else if (field === 'followedUp') castValue = value === 'true'
          else if (value === '') castValue = null
          return { ...c, [field]: castValue }
        }))

        // If followUpDate is set/cleared, also update followedUp accordingly
        if (field === 'followUpDate') {
          const followedUp = !!value
          await fetch('/api/calls/update', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              callId, field: 'followedUp', value: followedUp,
              editedBy: isAdmin ? 'admin' : (agentName || 'unknown'),
              editedById: isAgent ? agentId : null,
            }),
          })
          setCalls(prev => prev.map(c => c.id === callId ? { ...c, followedUp } : c))
        }
      }
    } catch { /* ignore */ }
    setSaving(null)
  }

  const handleKeyDown = (e: React.KeyboardEvent, callId: string, field: EditableField) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      saveEdit(callId, field, editValue)
    } else if (e.key === 'Escape') {
      cancelEdit()
    }
  }

  const handleDropdownChange = (callId: string, field: EditableField, value: string) => {
    setEditValue(value)
    saveEdit(callId, field, value)
  }

  const totalPages = Math.ceil(total / limit)

  const formatDuration = (s: number) => {
    if (s === 0) return '0s'
    const m = Math.floor(s / 60)
    const sec = s % 60
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`
  }

  const formatDate = (d: string) =>
    new Date(d).toLocaleString('en-IN', { timeZone: 'UTC', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true })

  const isEditingCell = (callId: string, field: EditableField) =>
    editing?.callId === callId && editing?.field === field

  const isSaving = (callId: string, field: EditableField) =>
    saving === `${callId}:${field}`

  // ─── Render editable cell ──────────────────────────
  const renderCell = (call: Call, field: EditableField, options?: string[]) => {
    const value = call[field]
    const displayValue = value === null || value === undefined ? '' : String(value)
    const cellSaving = isSaving(call.id, field)

    if (cellSaving) {
      return (
        <div className="flex items-center gap-1 text-xs text-gray-400 px-1">
          <div className="w-3 h-3 border border-green-400 border-t-transparent rounded-full animate-spin" />
        </div>
      )
    }

    if (isEditingCell(call.id, field)) {
      if (options) {
        return (
          <select
            className="w-full text-xs border border-green-400 rounded px-1 py-0.5 bg-green-50 focus:outline-none"
            value={editValue}
            onChange={(e) => handleDropdownChange(call.id, field, e.target.value)}
            onBlur={cancelEdit}
            autoFocus
          >
            {options.map(o => <option key={o} value={o}>{o || '—'}</option>)}
          </select>
        )
      }
      if (field === 'comment') {
        return (
          <textarea
            ref={el => { inputRef.current = el }}
            className="w-full text-xs border border-green-400 rounded px-1 py-0.5 bg-green-50 focus:outline-none resize-none"
            rows={2}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onKeyDown={(e) => handleKeyDown(e, call.id, field)}
            onBlur={() => saveEdit(call.id, field, editValue)}
          />
        )
      }
      return (
        <input
          ref={el => { inputRef.current = el }}
          type="text"
          className="w-full text-xs border border-green-400 rounded px-1 py-0.5 bg-green-50 focus:outline-none"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={(e) => handleKeyDown(e, call.id, field)}
          onBlur={() => saveEdit(call.id, field, editValue)}
        />
      )
    }

    // Display mode
    return (
      <div
        className="cursor-pointer hover:bg-green-50 px-1 py-0.5 min-h-[24px] flex items-center transition-colors group"
        onClick={() => startEdit(call, field)}
        title="Click to edit"
      >
        {field === 'followedUp' ? (
          <button
            onClick={(e) => {
              e.stopPropagation()
              saveEdit(call.id, 'followedUp', String(!call.followedUp))
            }}
            className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
              call.followedUp ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300 hover:border-green-400'
            }`}
          >
            {call.followedUp && (
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            )}
          </button>
        ) : field === 'rating' && displayValue ? (
          <span className="text-amber-500 text-xs">{'★'.repeat(parseInt(displayValue))}{'☆'.repeat(5 - parseInt(displayValue))}</span>
        ) : (
          <span className={`text-xs truncate ${displayValue ? '' : 'text-gray-300 group-hover:text-gray-400'}`}>
            {displayValue || '—'}
          </span>
        )}
        {field !== 'followedUp' && (
          <svg className="w-2.5 h-2.5 text-gray-300 ml-auto opacity-0 group-hover:opacity-100 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
          </svg>
        )}
      </div>
    )
  }

  const leadBadge = (score: string | null) => {
    if (!score) return null
    const colors: Record<string, string> = {
      hot: 'bg-red-100 text-red-700',
      warm: 'bg-amber-100 text-amber-700',
      cold: 'bg-blue-100 text-blue-700',
    }
    return (
      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${colors[score] || 'bg-gray-100 text-gray-600'}`}>
        {score}
      </span>
    )
  }

  // Cell border class
  const td = "px-2 py-1.5 border border-gray-200"

  return (
    <div className="p-4 md:p-6 flex flex-col" style={{ height: 'calc(100vh - 0px)' }}>
      {/* Header */}
      <div className="mb-4 shrink-0 flex items-start justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <svg className="w-5 h-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            Call Sheet
            {isAgent && <span className="text-sm font-normal text-gray-400 ml-2">({agentName})</span>}
            {selectedMonth && <span className="text-sm font-normal text-green-600 ml-2">— {formatMonthLabel(selectedMonth)}</span>}
          </h1>
          <p className="text-gray-400 text-xs mt-1">
            Click any cell to edit. Click column headers to sort.
            {isAdmin && <span className="ml-1 text-green-600 font-medium">Admin view — all agents</span>}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setShowHistory(!showHistory)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
              showHistory
                ? 'bg-green-50 border-green-200 text-green-700'
                : 'bg-white border-gray-200 text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Edit History
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-3 shrink-0">
        <input
          type="text"
          placeholder="Search phone or name..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1) }}
          className="bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm w-52 focus:outline-none focus:border-green-400"
        />
        {isAdmin && (
          <select
            value={filterAgent}
            onChange={(e) => { setFilterAgent(e.target.value); setPage(1) }}
            className="bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-green-400"
          >
            <option value="">All Agents</option>
            {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        )}
        <select
          value={filterStatus}
          onChange={(e) => { setFilterStatus(e.target.value); setPage(1) }}
          className="bg-white border border-gray-200 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-green-400"
        >
          <option value="">All Leads</option>
          <option value="hot">Hot</option>
          <option value="warm">Warm</option>
          <option value="cold">Cold</option>
        </select>
        <div className="ml-auto text-xs text-gray-400 self-center">
          {total} records
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-t-xl border border-gray-200 overflow-hidden flex-1 flex flex-col min-h-0">
        <div className="overflow-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-gray-50">
                <th className="px-2 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider w-8 border border-gray-200">#</th>
                {isAdmin && (
                  <th className={thSortable}>
                    Agent
                  </th>
                )}
                <th className={thSortable} onClick={() => handleSort('phoneNumber')}>
                  Phone <SortIcon field="phoneNumber" />
                </th>
                <th className={thSortable} onClick={() => handleSort('contactName')}>
                  Name <SortIcon field="contactName" />
                </th>
                <th className={thSortable} onClick={() => handleSort('duration')}>
                  Duration <SortIcon field="duration" />
                </th>
                <th className={thSortable} onClick={() => handleSort('callStatus')}>
                  Status <SortIcon field="callStatus" />
                </th>
                <th className={thSortable} onClick={() => handleSort('interested')}>
                  Interested <SortIcon field="interested" />
                </th>
                <th className={thSortable} onClick={() => handleSort('shopType')}>
                  Shop Type <SortIcon field="shopType" />
                </th>
                <th className={thSortable} onClick={() => handleSort('leadScore')}>
                  Lead <SortIcon field="leadScore" />
                </th>
                <th className={thSortable} onClick={() => handleSort('rating')}>
                  Rating <SortIcon field="rating" />
                </th>
                <th className="px-2 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider border border-gray-200 min-w-[120px]">
                  Follow Up
                </th>
                <th className="px-2 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider border border-gray-200 min-w-[160px]">
                  Comment
                </th>
                <th className="px-2 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider border border-gray-200">
                  Rec
                </th>
                <th className="px-2 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider border border-gray-200 min-w-[140px]">
                  AI Summary
                </th>
                <th className={thSortable} onClick={() => handleSort('calledAt')}>
                  Date <SortIcon field="calledAt" />
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={15} className="text-center py-12 text-gray-400 text-sm border border-gray-200">Loading...</td></tr>
              ) : calls.length === 0 ? (
                <tr><td colSpan={15} className="text-center py-12 text-gray-400 text-sm border border-gray-200">No calls found</td></tr>
              ) : calls.map((call, i) => (
                <tr key={call.id} className="hover:bg-blue-50/30 transition-colors">
                  <td className={`${td} text-[10px] text-gray-300`}>{(page - 1) * limit + i + 1}</td>
                  {isAdmin && (
                    <td className={td}>
                      <span className="text-xs font-medium text-gray-700">{call.agent?.name}</span>
                    </td>
                  )}
                  <td className={td}>
                    <span className="text-xs font-mono text-gray-800">{call.phoneNumber}</span>
                  </td>
                  <td className={`${td} min-w-[110px]`}>{renderCell(call, 'contactName')}</td>
                  <td className={`${td} text-xs text-gray-600`}>{formatDuration(call.duration)}</td>
                  <td className={`${td} min-w-[130px]`}>{renderCell(call, 'callStatus', CALL_STATUS_OPTIONS)}</td>
                  <td className={`${td} min-w-[90px]`}>{renderCell(call, 'interested', INTERESTED_OPTIONS)}</td>
                  <td className={`${td} min-w-[100px]`}>{renderCell(call, 'shopType', SHOP_TYPE_OPTIONS)}</td>
                  <td className={`${td} min-w-[70px]`}>
                    {editing?.callId === call.id && editing?.field === 'leadScore' ? (
                      renderCell(call, 'leadScore', LEAD_SCORE_OPTIONS)
                    ) : (
                      <div className="cursor-pointer" onClick={() => startEdit(call, 'leadScore')}>
                        {call.leadScore ? leadBadge(call.leadScore) : <span className="text-xs text-gray-300 hover:text-gray-400">—</span>}
                      </div>
                    )}
                  </td>
                  <td className={`${td} min-w-[80px]`}>{renderCell(call, 'rating', RATING_OPTIONS)}</td>
                  <td className={`${td} min-w-[120px]`}>
                    {isSaving(call.id, 'followUpDate') ? (
                      <div className="flex items-center gap-1 text-xs text-gray-400 px-1">
                        <div className="w-3 h-3 border border-green-400 border-t-transparent rounded-full animate-spin" />
                      </div>
                    ) : (
                      <input
                        type="date"
                        value={call.followUpDate ? call.followUpDate.slice(0, 10) : ''}
                        onChange={(e) => {
                          const val = e.target.value
                          saveEdit(call.id, 'followUpDate', val)
                        }}
                        className="w-full text-xs border border-gray-200 rounded px-1 py-0.5 bg-transparent hover:bg-green-50 focus:outline-none focus:border-green-400 cursor-pointer"
                      />
                    )}
                  </td>
                  <td className={`${td} min-w-[160px] max-w-[220px]`}>{renderCell(call, 'comment')}</td>
                  <td className={td}>
                    {call.recordingUrl ? (
                      <a href={call.recordingUrl} target="_blank" rel="noreferrer" className="text-green-600 hover:text-green-700">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </a>
                    ) : (
                      <span className="text-gray-300 text-xs">—</span>
                    )}
                  </td>
                  <td className={`${td} max-w-[180px]`}>
                    <span className="text-xs text-gray-500 truncate block" title={call.summary || ''}>
                      {call.summary ? (call.summary.length > 50 ? call.summary.slice(0, 50) + '...' : call.summary) : '—'}
                    </span>
                  </td>
                  <td className={`${td} text-xs text-gray-400 whitespace-nowrap`}>{formatDate(call.calledAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-2 border-t border-gray-200 bg-gray-50 shrink-0">
            <span className="text-xs text-gray-400">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-1">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1 text-xs rounded-lg border border-gray-200 hover:bg-white disabled:opacity-30"
              >
                Prev
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let p: number
                if (totalPages <= 5) p = i + 1
                else if (page <= 3) p = i + 1
                else if (page >= totalPages - 2) p = totalPages - 4 + i
                else p = page - 2 + i
                return (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`px-3 py-1 text-xs rounded-lg border ${
                      p === page ? 'bg-green-50 border-green-200 text-green-700 font-medium' : 'border-gray-200 hover:bg-white'
                    }`}
                  >
                    {p}
                  </button>
                )
              })}
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1 text-xs rounded-lg border border-gray-200 hover:bg-white disabled:opacity-30"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ─── Month Tabs (like Google Sheets) ──────────────────── */}
      <div className="bg-gray-100 border border-t-0 border-gray-200 rounded-b-xl flex items-center gap-0 overflow-x-auto shrink-0">
        <button
          onClick={() => { setSelectedMonth(''); setPage(1) }}
          className={`px-4 py-2 text-xs font-medium whitespace-nowrap border-r border-gray-200 transition-colors ${
            selectedMonth === ''
              ? 'bg-white text-green-700 shadow-sm'
              : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
          }`}
        >
          All
        </button>
        {months.map(m => (
          <button
            key={m}
            onClick={() => { setSelectedMonth(m); setPage(1) }}
            className={`px-4 py-2 text-xs font-medium whitespace-nowrap border-r border-gray-200 transition-colors ${
              selectedMonth === m
                ? 'bg-white text-green-700 shadow-sm'
                : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
            }`}
          >
            {formatMonthLabel(m)}
          </button>
        ))}
        <div className="flex-1" />
      </div>

      {/* ─── History Slide-out Panel ──────────────────── */}
      {isAdmin && showHistory && (
        <div className="fixed top-0 right-0 h-full w-96 bg-white border-l border-gray-200 shadow-xl z-50 flex flex-col">
          {/* Panel header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-gray-50 shrink-0">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-sm font-semibold text-gray-900">Edit History</span>
              <span className="text-[10px] text-gray-400">Last 30 days</span>
            </div>
            <button
              onClick={() => setShowHistory(false)}
              className="p-1 rounded hover:bg-gray-200 text-gray-400 hover:text-gray-600 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Panel body */}
          <div className="flex-1 overflow-y-auto">
            {historyLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-5 h-5 border-2 border-green-400 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : historyEdits.length === 0 ? (
              <div className="text-center py-12 text-gray-400 text-sm">No edits found</div>
            ) : (
              <div className="divide-y divide-gray-100">
                {historyEdits.map(edit => (
                  <div key={edit.id} className="px-4 py-3 hover:bg-gray-50/50">
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-medium ${edit.editedBy === 'admin' ? 'text-purple-600' : 'text-green-700'}`}>
                        {edit.editedBy}
                      </span>
                      <span className="text-[10px] text-gray-400">
                        {new Date(edit.createdAt).toLocaleString('en-IN', {
                          timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short',
                          hour: '2-digit', minute: '2-digit', hour12: true,
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-xs font-mono text-gray-700">{edit.phoneNumber}</span>
                      {edit.contactName && <span className="text-[10px] text-gray-400">({edit.contactName})</span>}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 text-[10px] font-medium">
                        {FIELD_LABELS[edit.field] || edit.field}
                      </span>
                      <span className="text-red-400 line-through truncate max-w-[100px]" title={edit.oldValue || ''}>
                        {edit.oldValue || '(empty)'}
                      </span>
                      <svg className="w-3 h-3 text-gray-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                      <span className="text-green-600 font-medium truncate max-w-[100px]" title={edit.newValue || ''}>
                        {edit.newValue || '(empty)'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Panel pagination */}
          {historyTotal > 30 && (
            <div className="flex items-center justify-between px-4 py-2 border-t border-gray-200 bg-gray-50 shrink-0">
              <span className="text-[10px] text-gray-400">
                {historyTotal} edits
              </span>
              <div className="flex gap-1">
                <button
                  onClick={() => setHistoryPage(p => Math.max(1, p - 1))}
                  disabled={historyPage === 1}
                  className="px-2 py-0.5 text-[10px] rounded border border-gray-200 hover:bg-white disabled:opacity-30"
                >
                  Prev
                </button>
                <span className="text-[10px] text-gray-500 self-center px-1">
                  {historyPage}/{Math.ceil(historyTotal / 30)}
                </span>
                <button
                  onClick={() => setHistoryPage(p => Math.min(Math.ceil(historyTotal / 30), p + 1))}
                  disabled={historyPage >= Math.ceil(historyTotal / 30)}
                  className="px-2 py-0.5 text-[10px] rounded border border-gray-200 hover:bg-white disabled:opacity-30"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
