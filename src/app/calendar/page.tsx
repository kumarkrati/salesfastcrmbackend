'use client'

import { useAuth } from '@/components/AuthProvider'
import { useCallback, useEffect, useState, useRef } from 'react'

interface FollowUp {
  id: string
  phoneNumber: string
  contactName: string | null
  comment: string | null
  callStatus: string | null
  interested: string | null
  leadScore: string | null
  calledAt: string
  followUpDate: string | null
  duration: number
  agent: { id: string; name: string }
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function getEffectiveDate(fu: FollowUp): string {
  const d = fu.followUpDate || fu.calledAt
  return new Date(d).toISOString().split('T')[0]
}

export default function CalendarPage() {
  const { isAdmin, isAgent, agentId, agentName } = useAuth()
  const [, setFollowUps] = useState<FollowUp[]>([])
  const [byDate, setByDate] = useState<Record<string, FollowUp[]>>({})
  const [loading, setLoading] = useState(true)
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [dragging, setDragging] = useState<string | null>(null) // callId being dragged
  const [dropTarget, setDropTarget] = useState<string | null>(null) // date being hovered
  const [saving, setSaving] = useState(false)

  // Month navigation
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1) // 1-indexed

  const monthStr = `${year}-${String(month).padStart(2, '0')}`

  const fetchFollowUps = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ month: monthStr })
    if (isAgent && agentId) params.set('agentId', agentId)
    try {
      const res = await fetch(`/api/calendar?${params}`)
      const data = await res.json()
      setFollowUps(data.calls || [])
      setByDate(data.byDate || {})
    } catch { /* ignore */ }
    setLoading(false)
  }, [monthStr, isAgent, agentId])

  useEffect(() => { fetchFollowUps() }, [fetchFollowUps])

  // ─── Calendar grid ──────────────────────────
  const firstDay = new Date(year, month - 1, 1).getDay()
  const daysInMonth = new Date(year, month, 0).getDate()
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

  const prevMonth = () => {
    if (month === 1) { setYear(y => y - 1); setMonth(12) }
    else setMonth(m => m - 1)
    setSelectedDate(null)
  }
  const nextMonth = () => {
    if (month === 12) { setYear(y => y + 1); setMonth(1) }
    else setMonth(m => m + 1)
    setSelectedDate(null)
  }

  // ─── Drag & Drop ──────────────────────────
  const dragRef = useRef<FollowUp | null>(null)

  const handleDragStart = (fu: FollowUp) => {
    setDragging(fu.id)
    dragRef.current = fu
  }

  const handleDragEnd = () => {
    setDragging(null)
    setDropTarget(null)
    dragRef.current = null
  }

  const handleDragOver = (e: React.DragEvent, dateStr: string) => {
    e.preventDefault()
    setDropTarget(dateStr)
  }

  const handleDragLeave = () => {
    setDropTarget(null)
  }

  const handleDrop = async (e: React.DragEvent, targetDateStr: string) => {
    e.preventDefault()
    setDropTarget(null)
    const fu = dragRef.current
    if (!fu) return

    const currentDate = getEffectiveDate(fu)
    if (currentDate === targetDateStr) return

    setSaving(true)
    try {
      const res = await fetch('/api/calls/update', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          callId: fu.id,
          field: 'followUpDate',
          value: targetDateStr + 'T00:00:00.000Z',
          editedBy: isAdmin ? 'admin' : (agentName || 'unknown'),
          editedById: isAgent ? agentId : null,
        }),
      })
      if (res.ok) {
        // Update local state
        setFollowUps(prev => prev.map(f =>
          f.id === fu.id ? { ...f, followUpDate: targetDateStr + 'T00:00:00.000Z' } : f
        ))
        // Rebuild byDate
        setByDate(prev => {
          const updated = { ...prev }
          // Remove from old date
          if (updated[currentDate]) {
            updated[currentDate] = updated[currentDate].filter(f => f.id !== fu.id)
            if (updated[currentDate].length === 0) delete updated[currentDate]
          }
          // Add to new date
          if (!updated[targetDateStr]) updated[targetDateStr] = []
          updated[targetDateStr] = [...updated[targetDateStr], { ...fu, followUpDate: targetDateStr + 'T00:00:00.000Z' }]
          return updated
        })
      }
    } catch { /* ignore */ }
    setSaving(false)
    setDragging(null)
    dragRef.current = null
  }

  // ─── Lead badge ──────────────────────────
  const leadColor = (score: string | null) => {
    if (score === 'hot') return 'bg-red-100 text-red-700 border-red-200'
    if (score === 'warm') return 'bg-amber-100 text-amber-700 border-amber-200'
    if (score === 'cold') return 'bg-blue-100 text-blue-700 border-blue-200'
    return 'bg-gray-100 text-gray-600 border-gray-200'
  }

  // ─── Selected date follow-ups ──────────────────
  const selectedFollowUps = selectedDate ? (byDate[selectedDate] || []) : []

  return (
    <div className="p-4 md:p-6 flex flex-col h-screen">
      {/* Header */}
      <div className="mb-4 shrink-0">
        <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <svg className="w-5 h-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
          Follow-up Calendar
          {isAgent && <span className="text-sm font-normal text-gray-400 ml-2">({agentName})</span>}
        </h1>
        <p className="text-gray-400 text-xs mt-1">
          Drag and drop follow-ups to reschedule. Click a date to see details.
          {saving && <span className="ml-2 text-green-600 font-medium">Saving...</span>}
        </p>
      </div>

      <div className="flex gap-4 flex-1 min-h-0">
        {/* Calendar */}
        <div className="flex-1 flex flex-col min-h-0">
          {/* Month nav */}
          <div className="flex items-center justify-between mb-3 shrink-0">
            <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h2 className="text-lg font-semibold text-gray-900">
              {MONTH_NAMES[month - 1]} {year}
            </h2>
            <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 mb-1 shrink-0">
            {DAY_NAMES.map(d => (
              <div key={d} className="text-center text-[10px] font-semibold text-gray-400 uppercase py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7 flex-1 border-t border-l border-gray-200 bg-white rounded-lg overflow-hidden">
            {loading ? (
              <div className="col-span-7 flex items-center justify-center py-20">
                <div className="w-6 h-6 border-2 border-green-400 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <>
                {/* Empty cells before first day */}
                {Array.from({ length: firstDay }, (_, i) => (
                  <div key={`empty-${i}`} className="border-r border-b border-gray-200 bg-gray-50/50 min-h-[80px]" />
                ))}

                {/* Day cells */}
                {Array.from({ length: daysInMonth }, (_, i) => {
                  const day = i + 1
                  const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
                  const isToday = dateStr === todayStr
                  const isSelected = dateStr === selectedDate
                  const dayFollowUps = byDate[dateStr] || []
                  const isDragOver = dropTarget === dateStr
                  const count = dayFollowUps.length

                  return (
                    <div
                      key={day}
                      className={`border-r border-b border-gray-200 min-h-[80px] p-1 cursor-pointer transition-colors relative ${
                        isSelected ? 'bg-green-50 ring-1 ring-inset ring-green-300' :
                        isDragOver ? 'bg-blue-50 ring-1 ring-inset ring-blue-300' :
                        isToday ? 'bg-amber-50/50' :
                        'hover:bg-gray-50'
                      }`}
                      onClick={() => setSelectedDate(dateStr === selectedDate ? null : dateStr)}
                      onDragOver={(e) => handleDragOver(e, dateStr)}
                      onDragLeave={handleDragLeave}
                      onDrop={(e) => handleDrop(e, dateStr)}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-medium ${
                          isToday ? 'bg-green-600 text-white w-5 h-5 rounded-full flex items-center justify-center' :
                          'text-gray-500'
                        }`}>
                          {day}
                        </span>
                        {count > 0 && (
                          <span className="text-[9px] font-bold text-green-600 bg-green-100 px-1.5 rounded-full">
                            {count}
                          </span>
                        )}
                      </div>

                      {/* Follow-up chips (max 3 visible) */}
                      <div className="mt-1 space-y-0.5">
                        {dayFollowUps.slice(0, 3).map(fu => (
                          <div
                            key={fu.id}
                            draggable
                            onDragStart={() => handleDragStart(fu)}
                            onDragEnd={handleDragEnd}
                            className={`text-[9px] px-1.5 py-0.5 rounded truncate cursor-grab active:cursor-grabbing border transition-opacity ${
                              leadColor(fu.leadScore)
                            } ${dragging === fu.id ? 'opacity-40' : ''}`}
                            onClick={(e) => e.stopPropagation()}
                            title={`${fu.phoneNumber} ${fu.contactName || ''} — ${fu.comment || 'No notes'}`}
                          >
                            {fu.contactName || fu.phoneNumber}
                          </div>
                        ))}
                        {count > 3 && (
                          <div className="text-[9px] text-gray-400 px-1">+{count - 3} more</div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </>
            )}
          </div>
        </div>

        {/* ─── Side Panel: Selected date detail ──────────────────── */}
        <div className="w-80 shrink-0 flex flex-col min-h-0">
          <div className="bg-white rounded-xl border border-gray-200 flex-1 flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-200 bg-gray-50 shrink-0">
              <h3 className="text-sm font-semibold text-gray-900">
                {selectedDate ? (
                  <>
                    {new Date(selectedDate + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
                    <span className="ml-2 text-xs font-normal text-gray-400">
                      {selectedFollowUps.length} follow-up{selectedFollowUps.length !== 1 ? 's' : ''}
                    </span>
                  </>
                ) : (
                  'Select a date'
                )}
              </h3>
            </div>

            <div className="flex-1 overflow-y-auto">
              {!selectedDate ? (
                <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                  <svg className="w-10 h-10 mb-2 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p className="text-xs">Click a date to view follow-ups</p>
                </div>
              ) : selectedFollowUps.length === 0 ? (
                <div className="text-center py-12 text-gray-400 text-xs">No follow-ups on this date</div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {selectedFollowUps.map(fu => (
                    <div
                      key={fu.id}
                      draggable
                      onDragStart={() => handleDragStart(fu)}
                      onDragEnd={handleDragEnd}
                      className={`px-4 py-3 hover:bg-gray-50/50 cursor-grab active:cursor-grabbing ${
                        dragging === fu.id ? 'opacity-40' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-mono text-gray-800">{fu.phoneNumber}</span>
                        {fu.leadScore && (
                          <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${
                            fu.leadScore === 'hot' ? 'bg-red-100 text-red-700' :
                            fu.leadScore === 'warm' ? 'bg-amber-100 text-amber-700' :
                            'bg-blue-100 text-blue-700'
                          }`}>
                            {fu.leadScore}
                          </span>
                        )}
                      </div>
                      {fu.contactName && (
                        <div className="text-xs font-medium text-gray-700 mb-0.5">{fu.contactName}</div>
                      )}
                      {isAdmin && (
                        <div className="text-[10px] text-purple-600 mb-0.5">Agent: {fu.agent.name}</div>
                      )}
                      <div className="flex gap-2 mb-1">
                        {fu.callStatus && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">{fu.callStatus}</span>
                        )}
                        {fu.interested && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-green-100 text-green-700">{fu.interested}</span>
                        )}
                      </div>
                      {fu.comment && (
                        <p className="text-[11px] text-gray-500 leading-relaxed">{fu.comment}</p>
                      )}
                      <div className="text-[10px] text-gray-300 mt-1 flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
                        </svg>
                        Drag to reschedule
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
