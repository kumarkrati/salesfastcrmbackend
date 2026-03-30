import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { todayStartIST, tomorrowStartIST, toISTDateString } from '@/lib/timezone'

export const dynamic = 'force-dynamic'

// GET /api/dashboard — overall stats
export async function GET(req: NextRequest) {
  const agentFilter = req.nextUrl.searchParams.get('agent') || undefined

  const today = todayStartIST()
  const tomorrow = tomorrowStartIST()

  const todayCallWhere = {
    calledAt: { gte: today, lt: tomorrow },
    ...(agentFilter ? { agentId: agentFilter } : {}),
  }

  const [
    totalAgents,
    activeAgents,
    totalCalls,
    todayCalls,
    completedCalls,
    hotLeads,
    warmLeads,
    coldLeads,
    recentCalls,
    agentPerformance,
    todayInbound,
    todayOutbound,
    todayCallsRaw,
    // Follow-ups: all calls with followedUp=true, grouped by date + agent
    followUpCalls,
    agents,
  ] = await Promise.all([
    prisma.agent.count(),
    prisma.agent.count({ where: { active: true } }),
    prisma.call.count(agentFilter ? { where: { agentId: agentFilter } } : undefined),
    prisma.call.count({ where: todayCallWhere }),
    prisma.call.count({ where: { status: 'completed', ...(agentFilter ? { agentId: agentFilter } : {}) } }),
    prisma.call.count({ where: { leadScore: 'hot', ...(agentFilter ? { agentId: agentFilter } : {}) } }),
    prisma.call.count({ where: { leadScore: 'warm', ...(agentFilter ? { agentId: agentFilter } : {}) } }),
    prisma.call.count({ where: { leadScore: 'cold', ...(agentFilter ? { agentId: agentFilter } : {}) } }),
    prisma.call.findMany({
      take: 10,
      orderBy: { calledAt: 'desc' },
      where: agentFilter ? { agentId: agentFilter } : undefined,
      include: { agent: { select: { name: true } } },
    }),
    prisma.agent.findMany({
      where: { active: true },
      include: {
        _count: { select: { calls: true } },
        calls: {
          where: { calledAt: { gte: today, lt: tomorrow } },
          select: { id: true, leadScore: true, duration: true },
        },
      },
    }),
    // Inbound/outbound counts
    prisma.call.count({ where: { ...todayCallWhere, direction: 'incoming' } }),
    prisma.call.count({ where: { ...todayCallWhere, direction: { not: 'incoming' } } }),
    // Raw today calls for duration distribution
    prisma.call.findMany({
      where: todayCallWhere,
      select: { duration: true, agentId: true },
    }),
    // Follow-ups
    prisma.call.findMany({
      where: {
        followedUp: true,
        ...(agentFilter ? { agentId: agentFilter } : {}),
      },
      select: {
        id: true,
        phoneNumber: true,
        contactName: true,
        comment: true,
        calledAt: true,
        followUpDate: true,
        agentId: true,
        agent: { select: { name: true } },
      },
      orderBy: { calledAt: 'desc' },
    }),
    prisma.agent.findMany({
      where: { active: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    }),
  ])

  const agentStats = agentPerformance.map((a) => ({
    id: a.id,
    name: a.name,
    totalCalls: a._count.calls,
    todayCalls: a.calls.length,
    todayDuration: a.calls.reduce((s, c) => s + c.duration, 0),
    todayHotLeads: a.calls.filter((c) => c.leadScore === 'hot').length,
  }))

  // Duration distribution buckets
  const durationBuckets = { '0s': 0, '1-30s': 0, '30s-1m': 0, '1-2m': 0, '2-5m': 0, '5m+': 0 }
  for (const c of todayCallsRaw) {
    const d = c.duration
    if (d <= 0) durationBuckets['0s']++
    else if (d <= 30) durationBuckets['1-30s']++
    else if (d <= 60) durationBuckets['30s-1m']++
    else if (d <= 120) durationBuckets['1-2m']++
    else if (d <= 300) durationBuckets['2-5m']++
    else durationBuckets['5m+']++
  }

  // Per-agent duration distribution
  const agentDurationBuckets: Record<string, typeof durationBuckets> = {}
  for (const c of todayCallsRaw) {
    if (!agentDurationBuckets[c.agentId]) {
      agentDurationBuckets[c.agentId] = { '0s': 0, '1-30s': 0, '30s-1m': 0, '1-2m': 0, '2-5m': 0, '5m+': 0 }
    }
    const d = c.duration
    const b = agentDurationBuckets[c.agentId]
    if (d <= 0) b['0s']++
    else if (d <= 30) b['1-30s']++
    else if (d <= 60) b['30s-1m']++
    else if (d <= 120) b['1-2m']++
    else if (d <= 300) b['2-5m']++
    else b['5m+']++
  }

  // Follow-ups grouped by date (use followUpDate if set, otherwise calledAt)
  const followUpsByDate: Record<string, { count: number; agents: Record<string, number> }> = {}
  for (const fu of followUpCalls) {
    const dateStr = fu.followUpDate ? toISTDateString(fu.followUpDate) : toISTDateString(fu.calledAt)
    if (!followUpsByDate[dateStr]) {
      followUpsByDate[dateStr] = { count: 0, agents: {} }
    }
    followUpsByDate[dateStr].count++
    const agentName = fu.agent.name
    followUpsByDate[dateStr].agents[agentName] = (followUpsByDate[dateStr].agents[agentName] || 0) + 1
  }

  return NextResponse.json({
    totalAgents,
    activeAgents,
    totalCalls,
    todayCalls,
    completedCalls,
    leads: { hot: hotLeads, warm: warmLeads, cold: coldLeads },
    recentCalls,
    agentStats,
    todayInbound,
    todayOutbound,
    durationBuckets,
    agentDurationBuckets,
    followUpsByDate,
    followUpCalls: followUpCalls.slice(0, 50),
    agents,
  })
}
