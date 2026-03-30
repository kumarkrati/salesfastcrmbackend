'use client'

import { useEffect, useState, useCallback } from 'react'

interface AgentStatus {
  id: string
  name: string
  phone: string | null
  liveStatus: string
  lastActiveAt: string | null
}

interface AgentInfo {
  id: string
  name: string
}

interface DashboardData {
  totalAgents: number
  activeAgents: number
  totalCalls: number
  todayCalls: number
  completedCalls: number
  leads: { hot: number; warm: number; cold: number }
  todayInbound: number
  todayOutbound: number
  durationBuckets: Record<string, number>
  agentDurationBuckets: Record<string, Record<string, number>>
  followUpsByDate: Record<string, { count: number; agents: Record<string, number> }>
  followUpCalls: {
    id: string
    phoneNumber: string
    contactName: string | null
    comment: string | null
    calledAt: string
    agentId: string
    agent: { name: string }
  }[]
  agents: AgentInfo[]
  recentCalls: {
    id: string
    phoneNumber: string
    duration: number
    leadScore: string | null
    summary: string | null
    status: string
    calledAt: string
    agent: { name: string }
  }[]
  agentStats: {
    id: string
    name: string
    totalCalls: number
    todayCalls: number
    todayDuration: number
    todayHotLeads: number
  }[]
}

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [agentStatuses, setAgentStatuses] = useState<AgentStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedAgent, setSelectedAgent] = useState('')
  const [followUpMonth, setFollowUpMonth] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })
  const [selectedDate, setSelectedDate] = useState<string | null>(null)

  const loadData = useCallback((agentId?: string) => {
    const params = agentId ? `?agent=${agentId}` : ''
    Promise.all([
      fetch(`/api/dashboard${params}`).then((r) => r.json()).catch(() => null),
      fetch('/api/agents/status').then((r) => r.json()).catch(() => []),
    ]).then(([dashData, statusData]) => {
      setData(dashData)
      setAgentStatuses(Array.isArray(statusData) ? statusData : [])
      setLoading(false)
    })
  }, [])

  useEffect(() => {
    loadData(selectedAgent || undefined)
  }, [loadData, selectedAgent])

  useEffect(() => {
    const interval = setInterval(() => {
      fetch('/api/agents/status').then((r) => r.json()).then((d) => {
        if (Array.isArray(d)) setAgentStatuses(d)
      }).catch(() => {})
    }, 10000)
    return () => clearInterval(interval)
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="flex items-center gap-3 text-gray-400">
          <div className="w-5 h-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
          Loading dashboard...
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-gray-400 gap-4 p-6">
        <p className="text-sm">Could not load dashboard. Make sure the database is set up.</p>
      </div>
    )
  }

  const onCallAgents = agentStatuses.filter((a) => a.liveStatus === 'on_call')
  const idleAgents = agentStatuses.filter((a) => a.liveStatus === 'idle')
  const offlineAgents = agentStatuses.filter((a) => a.liveStatus === 'offline')

  // Duration chart data
  const bucketLabels = Object.keys(data.durationBuckets)
  const bucketValues = Object.values(data.durationBuckets)
  const maxBucket = Math.max(...bucketValues, 1)

  // Follow-up calendar
  const [fuYear, fuMonthNum] = followUpMonth.split('-').map(Number)
  const daysInMonth = new Date(fuYear, fuMonthNum, 0).getDate()
  const firstDayOfWeek = new Date(fuYear, fuMonthNum - 1, 1).getDay()

  return (
    <div className="p-6 space-y-6 max-w-[1400px]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-400 mt-0.5">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {/* Agent Filter */}
          <select
            value={selectedAgent}
            onChange={(e) => { setSelectedAgent(e.target.value); setLoading(true) }}
            className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-sm text-gray-600 focus:outline-none focus:border-green-500"
          >
            <option value="">All Agents</option>
            {data.agents.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
          <button
            onClick={() => loadData(selectedAgent || undefined)}
            className="flex items-center gap-2 px-3 py-2 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-600 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {/* Live Team Status */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <h2 className="text-sm font-semibold text-gray-900">Live Team Status</h2>
          </div>
          <div className="flex gap-2">
            <StatusPill count={onCallAgents.length} label="On Call" color="green" />
            <StatusPill count={idleAgents.length} label="Idle" color="orange" />
            <StatusPill count={offlineAgents.length} label="Offline" color="gray" />
          </div>
        </div>
        {agentStatuses.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
            {agentStatuses.map((agent) => (
              <AgentStatusCard key={agent.id} agent={agent} />
            ))}
          </div>
        )}
      </div>

      {/* Inbound/Outbound + Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <StatCard label="Inbound Today" value={data.todayInbound} color="teal" icon="↙" />
        <StatCard label="Outbound Today" value={data.todayOutbound} color="indigo" icon="↗" />
        <StatCard label="Total Today" value={data.todayCalls} color="blue" />
        <StatCard label="Hot Leads" value={data.leads.hot} color="red" />
        <StatCard label="Warm Leads" value={data.leads.warm} color="orange" />
        <StatCard label="Cold Leads" value={data.leads.cold} color="cyan" />
      </div>

      {/* Call Duration Distribution Chart */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Call Duration Distribution</h2>
            <p className="text-xs text-gray-400 mt-0.5">Today&apos;s outbound calls by duration</p>
          </div>
          <div className="text-xs text-gray-400">
            {data.todayCalls} total calls
          </div>
        </div>
        <div className="flex items-end gap-3 h-48">
          {bucketLabels.map((label, i) => {
            const value = bucketValues[i]
            const heightPct = maxBucket > 0 ? (value / maxBucket) * 100 : 0
            const colors = [
              'bg-gray-300', 'bg-blue-400', 'bg-cyan-400', 'bg-green-400', 'bg-emerald-500', 'bg-green-600',
            ]
            return (
              <div key={label} className="flex-1 flex flex-col items-center gap-2">
                <span className="text-sm font-bold text-gray-900">{value}</span>
                <div className="w-full relative" style={{ height: '140px' }}>
                  <div
                    className={`absolute bottom-0 left-1/2 -translate-x-1/2 w-10 rounded-t-lg transition-all ${colors[i]}`}
                    style={{ height: `${Math.max(heightPct, 2)}%` }}
                  />
                </div>
                <span className="text-[11px] text-gray-500 font-medium whitespace-nowrap">{label}</span>
              </div>
            )
          })}
        </div>
      </div>

      {/* Agent Performance */}
      {data.agentStats.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-gray-900 mb-3">Agent Performance (Today)</h2>
          <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-gray-400 text-xs">
                  <th className="text-left px-4 py-3 font-medium">Agent</th>
                  <th className="text-right px-4 py-3 font-medium">Today</th>
                  <th className="text-right px-4 py-3 font-medium">Total</th>
                  <th className="text-right px-4 py-3 font-medium">Duration</th>
                  <th className="text-right px-4 py-3 font-medium">Hot Leads</th>
                </tr>
              </thead>
              <tbody>
                {data.agentStats.map((a) => (
                  <tr key={a.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors last:border-0">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-full bg-green-50 text-green-700 flex items-center justify-center text-xs font-bold">
                          {a.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-medium text-gray-900">{a.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-gray-900">{a.todayCalls}</td>
                    <td className="px-4 py-3 text-right text-gray-400">{a.totalCalls}</td>
                    <td className="px-4 py-3 text-right text-gray-400 tabular-nums">{formatDuration(a.todayDuration)}</td>
                    <td className="px-4 py-3 text-right">
                      {a.todayHotLeads > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-50 text-red-600 rounded-full text-xs font-medium">
                          {a.todayHotLeads}
                        </span>
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Follow-ups Calendar */}
      <div className="bg-white rounded-2xl border border-gray-200 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">Follow-up Calendar</h2>
            <p className="text-xs text-gray-400 mt-0.5">Follow-ups scheduled by agents</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const d = new Date(fuYear, fuMonthNum - 2, 1)
                setFollowUpMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
              }}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <svg className="w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <span className="text-sm font-medium text-gray-700 min-w-[120px] text-center">
              {new Date(fuYear, fuMonthNum - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
            </span>
            <button
              onClick={() => {
                const d = new Date(fuYear, fuMonthNum, 1)
                setFollowUpMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
              }}
              className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <svg className="w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        </div>

        {/* Calendar grid */}
        <div className="grid grid-cols-7 gap-1">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="text-center text-[10px] font-semibold text-gray-400 uppercase tracking-wider py-2">{d}</div>
          ))}
          {/* Empty cells for first week offset */}
          {Array.from({ length: firstDayOfWeek }).map((_, i) => (
            <div key={`empty-${i}`} className="h-20" />
          ))}
          {/* Day cells */}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const day = i + 1
            const dateStr = `${fuYear}-${String(fuMonthNum).padStart(2, '0')}-${String(day).padStart(2, '0')}`
            const dayData = data.followUpsByDate[dateStr]
            const now = new Date()
            const istToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
            const isToday = dateStr === istToday

            return (
              <div
                key={day}
                onClick={() => dayData && setSelectedDate(dateStr)}
                className={`h-20 rounded-xl border p-1.5 transition-colors ${
                  isToday ? 'border-green-300 bg-green-50/50' :
                  dayData ? 'border-blue-200 bg-blue-50/30 hover:bg-blue-100/40 cursor-pointer' : 'border-gray-100'
                } ${dayData ? 'cursor-pointer' : ''}`}
              >
                <div className={`text-xs font-medium ${isToday ? 'text-green-700' : 'text-gray-500'}`}>{day}</div>
                {dayData && (
                  <div className="mt-0.5">
                    <div className="text-xs font-bold text-blue-700">{dayData.count} follow-up{dayData.count > 1 ? 's' : ''}</div>
                    <div className="mt-0.5 space-y-px">
                      {Object.entries(dayData.agents).slice(0, 2).map(([agent, count]) => (
                        <div key={agent} className="text-[9px] text-gray-500 truncate">
                          {agent}: {count}
                        </div>
                      ))}
                      {Object.keys(dayData.agents).length > 2 && (
                        <div className="text-[9px] text-gray-400">+{Object.keys(dayData.agents).length - 2} more</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Follow-up Day Detail Modal */}
      {selectedDate && data.followUpsByDate[selectedDate] && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={() => setSelectedDate(null)}>
          <div className="bg-white rounded-2xl border border-gray-200 shadow-xl max-w-lg w-full max-h-[80vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-gray-900">Follow-ups</h2>
                <p className="text-sm text-gray-400 mt-0.5">
                  {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              </div>
              <button onClick={() => setSelectedDate(null)} className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Agent breakdown */}
            <div className="p-5 border-b border-gray-100">
              <div className="text-xs text-gray-400 mb-2 font-medium">By Agent</div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(data.followUpsByDate[selectedDate].agents).map(([agent, count]) => (
                  <div key={agent} className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-xl">
                    <span className="text-sm font-medium text-blue-700">{agent}</span>
                    <span className="text-xs font-bold text-blue-500 bg-blue-100 px-1.5 py-0.5 rounded-full">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Individual follow-up calls for this date */}
            <div className="p-5 space-y-3">
              <div className="text-xs text-gray-400 font-medium">
                {data.followUpsByDate[selectedDate].count} follow-up{data.followUpsByDate[selectedDate].count > 1 ? 's' : ''} total
              </div>
              {data.followUpCalls
                .filter((fu) => toISTDate(fu.calledAt) === selectedDate)
                .map((fu) => (
                  <div key={fu.id} className="bg-gray-50 border border-gray-200 rounded-xl p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {fu.contactName || fu.phoneNumber}
                        </div>
                        {fu.contactName && (
                          <div className="text-xs font-mono text-gray-400">{fu.phoneNumber}</div>
                        )}
                      </div>
                      <span className="text-xs text-gray-400 bg-white border border-gray-200 px-2 py-0.5 rounded-lg">
                        {fu.agent.name}
                      </span>
                    </div>
                    {fu.comment && (
                      <p className="mt-2 text-xs text-gray-500">{fu.comment}</p>
                    )}
                  </div>
                ))}
              {data.followUpCalls.filter((fu) => toISTDate(fu.calledAt) === selectedDate).length === 0 && (
                <div className="text-sm text-gray-400 text-center py-4">
                  Detailed call data not available for this date.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Recent Calls */}
      <div>
        <h2 className="text-sm font-semibold text-gray-900 mb-3">Recent Calls</h2>
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          {data.recentCalls.length === 0 ? (
            <div className="p-10 text-center text-gray-400 text-sm">
              No calls yet. Connect an agent to start.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-400 text-xs">
                    <th className="text-left px-4 py-3 font-medium">Agent</th>
                    <th className="text-left px-4 py-3 font-medium">Phone</th>
                    <th className="text-right px-4 py-3 font-medium">Duration</th>
                    <th className="text-center px-4 py-3 font-medium">Lead</th>
                    <th className="text-left px-4 py-3 font-medium">Summary</th>
                    <th className="text-center px-4 py-3 font-medium">Status</th>
                    <th className="text-right px-4 py-3 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentCalls.map((call) => (
                    <tr key={call.id} className="border-b border-gray-50 hover:bg-gray-50/50 transition-colors last:border-0">
                      <td className="px-4 py-3 font-medium text-gray-900">{call.agent.name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-gray-500">{call.phoneNumber}</td>
                      <td className="px-4 py-3 text-right text-gray-500 tabular-nums">{formatDuration(call.duration)}</td>
                      <td className="px-4 py-3 text-center">{leadBadge(call.leadScore)}</td>
                      <td className="px-4 py-3 text-gray-400 text-xs max-w-xs truncate">{call.summary || '—'}</td>
                      <td className="px-4 py-3 text-center">{statusBadge(call.status)}</td>
                      <td className="px-4 py-3 text-right text-gray-400 text-xs tabular-nums">
                        {new Date(call.calledAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function AgentStatusCard({ agent }: { agent: AgentStatus }) {
  const configs: Record<string, { bg: string; border: string; dot: string; label: string; labelColor: string; iconColor: string }> = {
    on_call: { bg: 'bg-green-50', border: 'border-green-200', dot: 'bg-green-500 animate-pulse', label: 'On Call', labelColor: 'text-green-600', iconColor: 'text-green-600' },
    idle: { bg: 'bg-orange-50', border: 'border-orange-200', dot: 'bg-orange-400', label: 'Idle', labelColor: 'text-orange-600', iconColor: 'text-orange-500' },
    offline: { bg: 'bg-gray-50', border: 'border-gray-200', dot: 'bg-gray-400', label: 'Offline', labelColor: 'text-gray-400', iconColor: 'text-gray-400' },
  }
  const c = configs[agent.liveStatus] || configs.offline
  return (
    <div className={`${c.bg} border ${c.border} rounded-xl p-3 flex flex-col gap-2`}>
      <div className="flex items-center justify-between">
        <div className={`w-8 h-8 rounded-full bg-white flex items-center justify-center text-xs font-bold ${c.iconColor}`}>
          {agent.name.charAt(0).toUpperCase()}
        </div>
        <span className={`w-2.5 h-2.5 rounded-full ${c.dot}`} />
      </div>
      <div>
        <div className="text-xs font-semibold text-gray-900 truncate">{agent.name}</div>
        <div className={`text-[10px] font-medium ${c.labelColor} mt-0.5`}>{c.label}</div>
      </div>
    </div>
  )
}

function StatusPill({ count, label, color }: { count: number; label: string; color: string }) {
  const cls: Record<string, string> = {
    green: 'bg-green-50 border-green-200 text-green-700',
    orange: 'bg-orange-50 border-orange-200 text-orange-700',
    gray: 'bg-gray-50 border-gray-200 text-gray-500',
  }
  const dotCls: Record<string, string> = { green: 'bg-green-500', orange: 'bg-orange-400', gray: 'bg-gray-400' }
  return (
    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium ${cls[color]}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dotCls[color]}`} />
      {count} {label}
    </div>
  )
}

function StatCard({ label, value, color, icon }: { label: string; value: number; color: string; icon?: string }) {
  const cls: Record<string, string> = {
    red: 'bg-red-50 border-red-100 text-red-700',
    orange: 'bg-orange-50 border-orange-100 text-orange-700',
    blue: 'bg-blue-50 border-blue-100 text-blue-700',
    green: 'bg-green-50 border-green-100 text-green-700',
    cyan: 'bg-cyan-50 border-cyan-100 text-cyan-700',
    purple: 'bg-purple-50 border-purple-100 text-purple-700',
    teal: 'bg-teal-50 border-teal-100 text-teal-700',
    indigo: 'bg-indigo-50 border-indigo-100 text-indigo-700',
    default: 'bg-white border-gray-200 text-gray-600',
  }
  return (
    <div className={`rounded-2xl border p-4 ${cls[color] || cls.default}`}>
      <div className="flex items-center gap-1.5">
        {icon && <span className="text-base">{icon}</span>}
        <span className="text-xs font-medium uppercase tracking-wider opacity-70">{label}</span>
      </div>
      <div className="text-2xl font-bold text-gray-900 mt-1">{value.toLocaleString()}</div>
    </div>
  )
}

/** Extract date string from DB timestamp (already stored as IST, no conversion needed) */
function toISTDate(isoString: string): string {
  const d = new Date(isoString)
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`
}

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

function leadBadge(score: string | null) {
  if (!score || score === 'neutral') return <span className="text-gray-300 text-xs">—</span>
  const map: Record<string, { label: string; cls: string }> = {
    hot: { label: 'Hot', cls: 'bg-red-50 text-red-600 border border-red-200' },
    warm: { label: 'Warm', cls: 'bg-orange-50 text-orange-600 border border-orange-200' },
    cold: { label: 'Cold', cls: 'bg-blue-50 text-blue-600 border border-blue-200' },
  }
  const s = map[score]
  if (!s) return <span className="text-gray-400 text-xs">{score}</span>
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.cls}`}>{s.label}</span>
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
