'use client'

import { useAuth } from '@/components/AuthProvider'
import { useCallback, useEffect, useState } from 'react'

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

export default function SheetHistoryPage() {
  const { isAdmin } = useAuth()
  const [edits, setEdits] = useState<SheetEdit[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const limit = 50

  const fetchHistory = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/sheet-history?page=${page}&limit=${limit}&days=30`)
      const data = await res.json()
      setEdits(data.edits || [])
      setTotal(data.total || 0)
    } catch {
      // ignore
    }
    setLoading(false)
  }, [page])

  useEffect(() => { fetchHistory() }, [fetchHistory])

  if (!isAdmin) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <svg className="w-12 h-12 text-gray-300 mx-auto mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <p className="text-gray-500 font-medium">Admin access required</p>
          <p className="text-gray-400 text-sm mt-1">Only admins can view edit history.</p>
        </div>
      </div>
    )
  }

  const totalPages = Math.ceil(total / limit)

  const formatDate = (d: string) =>
    new Date(d).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit', month: 'short',
      hour: '2-digit', minute: '2-digit', hour12: true,
    })

  const fieldLabel = (f: string) => {
    const labels: Record<string, string> = {
      contactName: 'Contact Name',
      callStatus: 'Call Status',
      interested: 'Interested',
      shopType: 'Shop Type',
      leadScore: 'Lead Score',
      rating: 'Rating',
      comment: 'Comment',
      followedUp: 'Follow Up',
    }
    return labels[f] || f
  }

  return (
    <div className="p-4 md:p-6">
      <div className="mb-5">
        <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <svg className="w-5 h-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Edit History
        </h1>
        <p className="text-gray-400 text-xs mt-1">All sheet edits from the last 30 days ({total} changes)</p>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-3 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">When</th>
                <th className="px-3 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Edited By</th>
                <th className="px-3 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Phone</th>
                <th className="px-3 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Contact</th>
                <th className="px-3 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Field</th>
                <th className="px-3 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Old Value</th>
                <th className="px-3 py-2.5 text-[10px] font-semibold text-gray-500 uppercase tracking-wider">New Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={7} className="text-center py-12 text-gray-400 text-sm">Loading...</td></tr>
              ) : edits.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12 text-gray-400 text-sm">No edits in the last 30 days</td></tr>
              ) : edits.map((edit) => (
                <tr key={edit.id} className="hover:bg-gray-50/50">
                  <td className="px-3 py-2 text-xs text-gray-500 whitespace-nowrap">{formatDate(edit.createdAt)}</td>
                  <td className="px-3 py-2">
                    <span className={`text-xs font-medium ${edit.editedBy === 'admin' ? 'text-purple-600' : 'text-green-700'}`}>
                      {edit.editedBy}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-xs font-mono text-gray-700">{edit.phoneNumber}</td>
                  <td className="px-3 py-2 text-xs text-gray-600">{edit.contactName || '—'}</td>
                  <td className="px-3 py-2">
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                      {fieldLabel(edit.field)}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <span className="text-xs text-red-500 line-through">{edit.oldValue || '(empty)'}</span>
                  </td>
                  <td className="px-3 py-2">
                    <span className="text-xs text-green-600 font-medium">{edit.newValue || '(empty)'}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100">
            <span className="text-xs text-gray-400">Page {page} of {totalPages}</span>
            <div className="flex gap-1">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1 text-xs rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-30"
              >
                Prev
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1 text-xs rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-30"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
