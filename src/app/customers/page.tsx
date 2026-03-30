'use client'

import { useAuth } from '@/components/AuthProvider'
import { useEffect, useState, useCallback } from 'react'

interface Customer {
  phoneNumber: string
  contactName: string | null
  totalCalls: number
  totalDuration: number
  avgDuration: number
  firstCall: string
  lastCall: string
  avgRating: number | null
  maxRating: number | null
  lastAgent: { id: string; name: string } | null
  allAgents: { id: string; name: string }[]
  leadScore: string | null
  callStatus: string | null
  interested: string | null
  shopType: string | null
  followedUp: boolean
  lastDirection: string | null
}

export default function CustomersPage() {
  const { isAgent, agentId } = useAuth()
  const [customers, setCustomers] = useState<Customer[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [sortBy, setSortBy] = useState('lastCall')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Customer | null>(null)

  const load = useCallback(() => {
    setLoading(true)
    const params = new URLSearchParams()
    if (search) params.set('search', search)
    if (isAgent && agentId) params.set('agentId', agentId)
    params.set('sort', sortBy)
    params.set('page', page.toString())
    fetch(`/api/customers?${params}`)
      .then((r) => r.json())
      .then((d) => { setCustomers(d.customers); setTotal(d.total) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [search, sortBy, page, isAgent, agentId])

  useEffect(() => { load() }, [load])

  const fmt = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = s % 60
    return `${m}:${sec.toString().padStart(2, '0')}`
  }

  const handleSearch = () => {
    setSearch(searchInput)
    setPage(1)
  }

  // Stats
  const totalCustomerCount = total
  const avgCallsPerCustomer = customers.length > 0
    ? Math.round(customers.reduce((s, c) => s + c.totalCalls, 0) / customers.length * 10) / 10
    : 0
  const hotLeadCount = customers.filter((c) => c.leadScore === 'hot').length
  const followUpCount = customers.filter((c) => c.followedUp).length

  return (
    <div className="p-6 space-y-6 max-w-[1400px]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Customers</h1>
          <p className="text-sm text-gray-400 mt-0.5">{total} unique customers</p>
        </div>
        <button
          onClick={load}
          className="flex items-center gap-2 px-3 py-2 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-600 transition-colors"
        >
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard label="Total Customers" value={totalCustomerCount} color="green" />
        <StatCard label="Avg Calls/Customer" value={avgCallsPerCustomer} color="blue" />
        <StatCard label="Hot Leads" value={hotLeadCount} color="red" />
        <StatCard label="Follow-ups" value={followUpCount} color="amber" />
      </div>

      {/* Search + Sort */}
      <div className="flex gap-3 items-center">
        <div className="flex-1 flex gap-2">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Search by phone or name..."
            className="flex-1 max-w-sm bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30"
          />
          <button
            onClick={handleSearch}
            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-medium transition-colors"
          >
            Search
          </button>
          {search && (
            <button
              onClick={() => { setSearch(''); setSearchInput(''); setPage(1) }}
              className="px-3 py-2 bg-white hover:bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-500 transition-colors"
            >
              Clear
            </button>
          )}
        </div>
        <select
          value={sortBy}
          onChange={(e) => { setSortBy(e.target.value); setPage(1) }}
          className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-sm text-gray-700 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30"
        >
          <option value="lastCall">Latest Activity</option>
          <option value="calls">Most Calls</option>
          <option value="rating">Highest Rating</option>
        </select>
      </div>

      {/* Customer Table */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center h-48">
            <div className="flex items-center gap-3 text-gray-400">
              <div className="w-5 h-5 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
              Loading customers...
            </div>
          </div>
        ) : customers.length === 0 ? (
          <div className="p-10 text-center text-gray-400 text-sm">No customers found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-gray-400 text-xs">
                  <th className="text-left px-4 py-3 font-medium">Customer</th>
                  <th className="text-center px-4 py-3 font-medium">Calls</th>
                  <th className="text-center px-4 py-3 font-medium">Total Time</th>
                  <th className="text-center px-4 py-3 font-medium">Avg Duration</th>
                  <th className="text-center px-4 py-3 font-medium">Last Agent</th>
                  <th className="text-center px-4 py-3 font-medium">Status</th>
                  <th className="text-center px-4 py-3 font-medium">Lead</th>
                  <th className="text-center px-4 py-3 font-medium">Interested</th>
                  <th className="text-center px-4 py-3 font-medium">Rating</th>
                  <th className="text-right px-4 py-3 font-medium">Last Call</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr
                    key={c.phoneNumber}
                    className="border-b border-gray-50 hover:bg-gray-50/50 cursor-pointer transition-colors last:border-0"
                    onClick={() => setSelected(c)}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-green-50 border border-green-200 flex items-center justify-center shrink-0">
                          <span className="text-xs font-bold text-green-600">
                            {(c.contactName || c.phoneNumber).charAt(0).toUpperCase()}
                          </span>
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">{c.contactName || 'Unknown'}</div>
                          <div className="font-mono text-xs text-gray-400">{c.phoneNumber}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-200 text-xs font-medium">
                        {c.totalCalls}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-gray-500 tabular-nums">{fmt(c.totalDuration)}</td>
                    <td className="px-4 py-3 text-center text-gray-500 tabular-nums">{fmt(c.avgDuration)}</td>
                    <td className="px-4 py-3 text-center text-gray-600 text-xs">{c.lastAgent?.name || '—'}</td>
                    <td className="px-4 py-3 text-center">{callStatusBadge(c.callStatus)}</td>
                    <td className="px-4 py-3 text-center">{leadBadge(c.leadScore)}</td>
                    <td className="px-4 py-3 text-center">{interestedBadge(c.interested)}</td>
                    <td className="px-4 py-3 text-center text-amber-500 text-xs">
                      {c.avgRating ? `${c.avgRating} ★` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right text-gray-400 text-xs whitespace-nowrap tabular-nums">
                      {new Date(c.lastCall).toLocaleDateString('en-IN', { timeZone: 'UTC' })}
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
          <span className="px-3 py-1.5 text-sm text-gray-400">
            Page {page} of {Math.ceil(total / 30)}
          </span>
          <button
            disabled={page * 30 >= total}
            onClick={() => setPage(page + 1)}
            className="px-3 py-1.5 bg-white border border-gray-200 rounded-lg text-sm text-gray-600 disabled:opacity-30 hover:bg-gray-50 transition-colors"
          >
            Next
          </button>
        </div>
      )}

      {/* Customer Detail Modal */}
      {selected && <CustomerModal customer={selected} onClose={() => setSelected(null)} />}
    </div>
  )
}

function CustomerModal({ customer: c, onClose }: { customer: Customer; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xl max-w-lg w-full max-h-[85vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-green-50 border border-green-200 flex items-center justify-center">
              <span className="text-sm font-bold text-green-600">
                {(c.contactName || c.phoneNumber).charAt(0).toUpperCase()}
              </span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">{c.contactName || 'Unknown'}</h2>
              <p className="text-sm font-mono text-gray-400">{c.phoneNumber}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Key Metrics */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-blue-700">{c.totalCalls}</div>
              <div className="text-[10px] text-blue-500 font-medium mt-0.5">Total Calls</div>
            </div>
            <div className="bg-purple-50 border border-purple-200 rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-purple-700">{fmt(c.totalDuration)}</div>
              <div className="text-[10px] text-purple-500 font-medium mt-0.5">Total Time</div>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center">
              <div className="text-2xl font-bold text-amber-600">{c.avgRating ? `${c.avgRating} ★` : '—'}</div>
              <div className="text-[10px] text-amber-500 font-medium mt-0.5">Avg Rating</div>
            </div>
          </div>

          {/* Details */}
          <div className="space-y-3">
            <DetailRow label="First Contact" value={new Date(c.firstCall).toLocaleDateString('en-IN', { timeZone: 'UTC' })} />
            <DetailRow label="Last Contact" value={new Date(c.lastCall).toLocaleDateString('en-IN', { timeZone: 'UTC' })} />
            <DetailRow label="Avg Call Duration" value={fmt(c.avgDuration)} />
            <DetailRow label="Last Direction" value={c.lastDirection === 'incoming' ? 'Inbound' : 'Outbound'} />
            <DetailRow label="Last Agent" value={c.lastAgent?.name || '—'} />
            {c.shopType && <DetailRow label="Shop Type" value={c.shopType} />}
          </div>

          {/* Tags */}
          <div className="flex flex-wrap gap-2">
            {c.callStatus && callStatusBadge(c.callStatus)}
            {c.leadScore && leadBadge(c.leadScore)}
            {c.interested && interestedBadge(c.interested)}
            {c.followedUp && (
              <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-50 text-yellow-700 border border-yellow-200">
                Follow-up
              </span>
            )}
          </div>

          {/* All Agents */}
          {c.allAgents.length > 0 && (
            <div>
              <div className="text-xs text-gray-400 mb-2">Spoke with</div>
              <div className="flex flex-wrap gap-1.5">
                {c.allAgents.map((a) => (
                  <span key={a.id} className="px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-lg text-xs text-gray-600 font-medium">
                    {a.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0">
      <span className="text-xs text-gray-400">{label}</span>
      <span className="text-sm text-gray-700 font-medium">{value}</span>
    </div>
  )
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  const colors: Record<string, string> = {
    green: 'bg-green-50 border-green-200 text-green-700',
    blue: 'bg-blue-50 border-blue-200 text-blue-700',
    red: 'bg-red-50 border-red-200 text-red-700',
    amber: 'bg-amber-50 border-amber-200 text-amber-700',
  }
  return (
    <div className={`rounded-2xl border p-4 ${colors[color]}`}>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-xs opacity-70 mt-0.5">{label}</div>
    </div>
  )
}

function fmt(s: number) {
  const m = Math.floor(s / 60)
  const sec = s % 60
  return `${m}:${sec.toString().padStart(2, '0')}`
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

function callStatusBadge(callStatus: string | null) {
  if (!callStatus) return <span className="text-gray-300">—</span>
  const cls: Record<string, string> = {
    'Not Interested': 'bg-red-50 text-red-600 border border-red-200',
    'Unreachable': 'bg-red-50 text-red-500 border border-red-200',
    'Spoke will try app': 'bg-blue-50 text-blue-600 border border-blue-200',
    'Busy, Followup': 'bg-orange-50 text-orange-600 border border-orange-200',
    'Really Interested': 'bg-green-50 text-green-600 border border-green-200',
    'Interested': 'bg-amber-50 text-amber-600 border border-amber-200',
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
