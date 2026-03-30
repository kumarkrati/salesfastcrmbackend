import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const SORTABLE_FIELDS = ['calledAt', 'duration', 'phoneNumber', 'contactName', 'callStatus', 'interested', 'shopType', 'leadScore', 'rating']

// GET /api/calls — list calls with filters
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const agentId = searchParams.get('agentId')
  const leadScore = searchParams.get('leadScore')
  const status = searchParams.get('status')
  const date = searchParams.get('date') // YYYY-MM-DD
  const month = searchParams.get('month') // YYYY-MM
  const search = searchParams.get('search')
  const sortBy = searchParams.get('sortBy') || 'calledAt'
  const sortDir = searchParams.get('sortDir') === 'asc' ? 'asc' : 'desc'
  const page = parseInt(searchParams.get('page') || '1')
  const limit = parseInt(searchParams.get('limit') || '50')

  const where: Record<string, unknown> = {}
  if (agentId) where.agentId = agentId
  if (leadScore) where.leadScore = leadScore
  if (status) where.status = status
  if (date) {
    const start = new Date(date)
    const end = new Date(date)
    end.setDate(end.getDate() + 1)
    where.calledAt = { gte: start, lt: end }
  }
  if (month) {
    const [y, m] = month.split('-').map(Number)
    const start = new Date(y, m - 1, 1)
    const end = new Date(y, m, 1)
    where.calledAt = { gte: start, lt: end }
  }
  if (search) {
    where.OR = [
      { phoneNumber: { contains: search } },
      { contactName: { contains: search, mode: 'insensitive' } },
    ]
  }

  // Build orderBy
  const orderField = SORTABLE_FIELDS.includes(sortBy) ? sortBy : 'calledAt'
  const orderBy = { [orderField]: sortDir }

  const [calls, total, agents, monthsRaw] = await Promise.all([
    prisma.call.findMany({
      where,
      include: { agent: { select: { id: true, name: true } } },
      orderBy,
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.call.count({ where }),
    prisma.agent.findMany({
      where: { active: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
    // Get distinct months that have calls
    prisma.$queryRawUnsafe<Array<{ month: string }>>(
      `SELECT DISTINCT TO_CHAR("calledAt", 'YYYY-MM') as month FROM "Call" ORDER BY month DESC`
    ),
  ])

  const months = monthsRaw.map((r: { month: string }) => r.month)

  return NextResponse.json({ calls, total, page, limit, agents, months })
}

// POST /api/calls — create a call record (from Flutter app)
export async function POST(req: NextRequest) {
  const body = await req.json()
  const { agentId, phoneNumber, contactName, duration, direction, simSlot, calledAt } = body

  if (!agentId || !phoneNumber) {
    return NextResponse.json({ error: 'agentId and phoneNumber required' }, { status: 400 })
  }

  const call = await prisma.call.create({
    data: {
      agentId,
      phoneNumber,
      contactName: contactName || null,
      duration: duration || 0,
      direction: direction || 'outbound',
      simSlot: simSlot ?? 0,
      calledAt: calledAt ? new Date(calledAt) : new Date(),
    },
  })

  return NextResponse.json(call, { status: 201 })
}
