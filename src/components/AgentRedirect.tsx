'use client'

import { useAuth } from './AuthProvider'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'

// Redirect agents away from admin-only pages
const ADMIN_ONLY_PATHS = ['/', '/agents', '/settings']

export default function AgentRedirect() {
  const { isAgent } = useAuth()
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    if (isAgent && ADMIN_ONLY_PATHS.includes(pathname)) {
      router.replace('/sheet')
    }
  }, [isAgent, pathname, router])

  return null
}
