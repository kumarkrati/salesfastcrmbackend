'use client'

import { createContext, useContext, useEffect, useState } from 'react'

const AUTH_KEY = 'salefast_auth'

interface AuthUser {
  role: 'admin' | 'agent'
  token: string
  agent?: { id: string; name: string; phone: string }
}

interface AuthContextType {
  user: AuthUser | null
  isAdmin: boolean
  isAgent: boolean
  agentId: string | null
  agentName: string | null
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isAdmin: false,
  isAgent: false,
  agentId: null,
  agentName: null,
})

export function useAuth() {
  return useContext(AuthContext)
}

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined) // undefined = loading
  const [mobile, setMobile] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    // Migrate old auth key
    const oldAuth = localStorage.getItem('salefast_admin_auth')
    if (oldAuth === 'true') {
      const adminUser: AuthUser = { role: 'admin', token: 'admin' }
      localStorage.setItem(AUTH_KEY, JSON.stringify(adminUser))
      localStorage.removeItem('salefast_admin_auth')
      setUser(adminUser)
      return
    }

    const stored = localStorage.getItem(AUTH_KEY)
    if (stored) {
      try {
        setUser(JSON.parse(stored))
      } catch {
        setUser(null)
      }
    } else {
      setUser(null)
    }
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, password }),
      })

      const data = await res.json()

      if (res.ok && data.success) {
        const authUser: AuthUser = {
          role: data.role,
          token: data.token,
          agent: data.agent,
        }
        localStorage.setItem(AUTH_KEY, JSON.stringify(authUser))
        setUser(authUser)
      } else {
        setError(data.error || 'Invalid credentials')
      }
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Loading state
  if (user === undefined) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  // Login form
  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-green-50 border border-green-200 mb-4">
              <svg className="w-7 h-7 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">SaleFast</h1>
            <p className="text-gray-400 text-sm mt-1">Sign in as Admin or Agent</p>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900 mb-1">Welcome back</h2>
            <p className="text-gray-400 text-sm mb-6">Enter your mobile/name and password</p>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1.5">Mobile Number or Agent Name</label>
                <input
                  type="text"
                  placeholder="Enter mobile or agent name"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  required
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-500 mb-1.5">Password</label>
                <input
                  type="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:border-green-500 focus:ring-1 focus:ring-green-500/30 transition-colors"
                />
              </div>

              {error && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5">
                  <svg className="w-4 h-4 text-red-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <span className="text-red-600 text-xs">{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-green-600 hover:bg-green-500 disabled:bg-green-300 text-white font-semibold py-3 rounded-xl text-sm transition-all duration-200 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Signing in...
                  </>
                ) : (
                  'Sign In'
                )}
              </button>
            </form>
          </div>

          <p className="text-center text-gray-300 text-xs mt-6">
            SaleFast Call Center Dashboard v1.0
          </p>
        </div>
      </div>
    )
  }

  const ctx: AuthContextType = {
    user,
    isAdmin: user.role === 'admin',
    isAgent: user.role === 'agent',
    agentId: user.agent?.id ?? null,
    agentName: user.agent?.name ?? null,
  }

  return <AuthContext.Provider value={ctx}>{children}</AuthContext.Provider>
}

export function useLogout() {
  const logout = () => {
    localStorage.removeItem(AUTH_KEY)
    localStorage.removeItem('salefast_admin_auth')
    window.location.reload()
  }
  return logout
}
