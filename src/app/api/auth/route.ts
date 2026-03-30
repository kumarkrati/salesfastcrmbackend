import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const ADMIN_MOBILE = '7900162549'
const ADMIN_PASSWORD = '27Thjanuary'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const { mobile, password } = body

  if (!mobile || !password) {
    return NextResponse.json({ error: 'Mobile and password are required' }, { status: 400 })
  }

  // Admin login
  if (mobile === ADMIN_MOBILE && password === ADMIN_PASSWORD) {
    return NextResponse.json({ success: true, token: 'admin', role: 'admin' })
  }

  // Agent login — try by phone number or name
  try {
    const agent = await prisma.agent.findFirst({
      where: {
        active: true,
        OR: [
          { phone: mobile },
          { name: mobile },
        ],
      },
    })

    if (agent && agent.password === password) {
      return NextResponse.json({
        success: true,
        token: agent.id,
        role: 'agent',
        agent: {
          id: agent.id,
          name: agent.name,
          phone: agent.phone,
        },
      })
    }
  } catch {
    // DB error — fall through
  }

  return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
}
