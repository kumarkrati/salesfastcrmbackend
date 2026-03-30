import type { Metadata } from 'next'
import localFont from 'next/font/local'
import './globals.css'
import AuthProvider from '@/components/AuthProvider'
import Sidebar from '@/components/Sidebar'
import AgentRedirect from '@/components/AgentRedirect'

const geistSans = localFont({
  src: './fonts/GeistVF.woff',
  variable: '--font-geist-sans',
  weight: '100 900',
})

export const metadata: Metadata = {
  title: 'SaleFast Dashboard',
  description: 'Call center admin dashboard',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} font-sans bg-gray-50 text-gray-900 antialiased`}>
        <AuthProvider>
          <AgentRedirect />
          <div className="flex min-h-screen">
            <Sidebar />
            <main className="flex-1 overflow-auto">{children}</main>
          </div>
        </AuthProvider>
      </body>
    </html>
  )
}
