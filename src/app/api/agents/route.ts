import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

// GET /api/agents — list all agents with stats
export async function GET() {
  const agents = await prisma.agent.findMany({
    include: {
      _count: { select: { calls: true } },
      calls: {
        select: { leadScore: true, duration: true, calledAt: true },
        orderBy: { calledAt: 'desc' },
        take: 100,
      },
    },
    orderBy: { createdAt: 'desc' },
  })

  const result = agents.map((agent) => {
    const totalCalls = agent._count.calls
    const totalDuration = agent.calls.reduce((sum, c) => sum + c.duration, 0)
    const hotLeads = agent.calls.filter((c) => c.leadScore === 'hot').length
    const warmLeads = agent.calls.filter((c) => c.leadScore === 'warm').length
    const todayCalls = agent.calls.filter(
      (c) => c.calledAt.toDateString() === new Date().toDateString()
    ).length

    return {
      id: agent.id,
      name: agent.name,
      phone: agent.phone,
      email: agent.email,
      active: agent.active,
      simSlot: agent.simSlot,
      liveStatus: agent.liveStatus,
      lastActiveAt: agent.lastActiveAt,
      createdAt: agent.createdAt,
      stats: { totalCalls, totalDuration, hotLeads, warmLeads, todayCalls },
    }
  })

  return NextResponse.json(result)
}

// POST /api/agents — create or register an agent
export async function POST(req: NextRequest) {
  const body = await req.json()
  const { name, phone, email, deviceId, simSlot, password } = body

  if (!name) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 })
  }

  const agent = await prisma.agent.create({
    data: {
      name,
      phone: phone || null,
      email: email || null,
      deviceId: deviceId || null,
      simSlot: simSlot ?? 0,
      password: password || null,
    },
  })

  return NextResponse.json(agent, { status: 201 })
}

// DELETE /api/agents?id=xxx — delete an agent and their calls
export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')

  if (!id) {
    return NextResponse.json({ error: 'id is required' }, { status: 400 })
  }

  try {
    // Delete all calls first (foreign key constraint)
    await prisma.call.deleteMany({ where: { agentId: id } })
    await prisma.agent.delete({ where: { id } })
    return NextResponse.json({ success: true })
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Failed to delete agent'
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
