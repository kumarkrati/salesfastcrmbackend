import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

// GET /api/calendar — get follow-up calls for a month
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const month = searchParams.get('month') // YYYY-MM
  const agentId = searchParams.get('agentId')

  if (!month) {
    return NextResponse.json({ error: 'month is required (YYYY-MM)' }, { status: 400 })
  }

  const [y, m] = month.split('-').map(Number)
  const start = new Date(y, m - 1, 1)
  const end = new Date(y, m, 1)

  const where: Record<string, unknown> = {
    followedUp: true,
    OR: [
      // Calls with explicit followUpDate in this month
      { followUpDate: { gte: start, lt: end } },
      // Legacy: calls with followedUp=true but no followUpDate, use calledAt
      { followUpDate: null, calledAt: { gte: start, lt: end } },
    ],
  }
  if (agentId) where.agentId = agentId

  const calls = await prisma.call.findMany({
    where,
    select: {
      id: true,
      phoneNumber: true,
      contactName: true,
      comment: true,
      callStatus: true,
      interested: true,
      leadScore: true,
      calledAt: true,
      followUpDate: true,
      followedUp: true,
      duration: true,
      agent: { select: { id: true, name: true } },
    },
    orderBy: { calledAt: 'desc' },
  })

  // Group by date (use followUpDate if set, else calledAt)
  const byDate: Record<string, typeof calls> = {}
  for (const c of calls) {
    const d = c.followUpDate || c.calledAt
    const dateStr = d.toISOString().split('T')[0]
    if (!byDate[dateStr]) byDate[dateStr] = []
    byDate[dateStr].push(c)
  }

  return NextResponse.json({ calls, byDate })
}
