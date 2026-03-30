import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

// GET /api/customers — aggregated customer insights
export async function GET(req: NextRequest) {
  const search = req.nextUrl.searchParams.get('search') || ''
  const agentId = req.nextUrl.searchParams.get('agentId') || ''
  const sortBy = req.nextUrl.searchParams.get('sort') || 'lastCall'
  const page = parseInt(req.nextUrl.searchParams.get('page') || '1')
  const limit = 30

  // Build where clause
  const baseWhere: Record<string, unknown> = {}
  if (agentId) baseWhere.agentId = agentId
  if (search) {
    baseWhere.OR = [
      { phoneNumber: { contains: search, mode: 'insensitive' as const } },
      { contactName: { contains: search, mode: 'insensitive' as const } },
    ]
  }
  const hasWhere = Object.keys(baseWhere).length > 0

  // Get all calls grouped by phone number using raw aggregation
  const customers = await prisma.call.groupBy({
    by: ['phoneNumber'],
    _count: { id: true },
    _max: { calledAt: true, contactName: true, rating: true },
    _min: { calledAt: true },
    _avg: { rating: true, duration: true },
    _sum: { duration: true },
    ...(hasWhere ? { where: baseWhere } : {}),
    orderBy: sortBy === 'calls'
      ? { _count: { id: 'desc' as const } }
      : sortBy === 'rating'
        ? { _avg: { rating: 'desc' as const } }
        : { _max: { calledAt: 'desc' as const } },
    skip: (page - 1) * limit,
    take: limit,
  })

  // Get total count for pagination
  const totalResult = await prisma.call.groupBy({
    by: ['phoneNumber'],
    ...(hasWhere ? { where: baseWhere } : {}),
  })
  const totalCustomers = totalResult.length

  // For each customer, get their latest call details (last agent, lead score, sentiment, etc.)
  const phoneNumbers = customers.map((c) => c.phoneNumber)

  const latestCalls = await prisma.call.findMany({
    where: { phoneNumber: { in: phoneNumbers } },
    orderBy: { calledAt: 'desc' },
    select: {
      phoneNumber: true,
      contactName: true,
      leadScore: true,
      callStatus: true,
      sentiment: true,
      interested: true,
      shopType: true,
      rating: true,
      comment: true,
      followedUp: true,
      direction: true,
      agent: { select: { id: true, name: true } },
    },
  })

  // Build a map: phoneNumber -> latest call info (first occurrence since ordered desc)
  const latestMap: Record<string, typeof latestCalls[0]> = {}
  for (const call of latestCalls) {
    if (!latestMap[call.phoneNumber]) {
      latestMap[call.phoneNumber] = call
    }
  }

  // Also get unique agents per customer
  const agentCalls = await prisma.call.findMany({
    where: { phoneNumber: { in: phoneNumbers } },
    select: { phoneNumber: true, agent: { select: { id: true, name: true } } },
    distinct: ['phoneNumber', 'agentId'],
  })
  const agentMap: Record<string, { id: string; name: string }[]> = {}
  for (const ac of agentCalls) {
    if (!agentMap[ac.phoneNumber]) agentMap[ac.phoneNumber] = []
    agentMap[ac.phoneNumber].push(ac.agent)
  }

  // Build response
  const result = customers.map((c) => {
    const latest = latestMap[c.phoneNumber]
    return {
      phoneNumber: c.phoneNumber,
      contactName: latest?.contactName || c._max.contactName || null,
      totalCalls: c._count.id,
      totalDuration: c._sum.duration || 0,
      avgDuration: Math.round(c._avg.duration || 0),
      firstCall: c._min.calledAt,
      lastCall: c._max.calledAt,
      avgRating: c._avg.rating ? Math.round(c._avg.rating * 10) / 10 : null,
      maxRating: c._max.rating,
      lastAgent: latest?.agent || null,
      allAgents: agentMap[c.phoneNumber] || [],
      leadScore: latest?.leadScore || null,
      callStatus: latest?.callStatus || null,
      interested: latest?.interested || null,
      shopType: latest?.shopType || null,
      followedUp: latest?.followedUp || false,
      lastDirection: latest?.direction || null,
    }
  })

  return NextResponse.json({ customers: result, total: totalCustomers })
}
