import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

// POST /api/agents/status — update agent live status
export async function POST(req: NextRequest) {
  const body = await req.json()
  const { agentId, status } = body

  if (!agentId || !status) {
    return NextResponse.json({ error: 'agentId and status are required' }, { status: 400 })
  }

  const validStatuses = ['on_call', 'idle', 'offline']
  if (!validStatuses.includes(status)) {
    return NextResponse.json(
      { error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` },
      { status: 400 }
    )
  }

  const agent = await prisma.agent.update({
    where: { id: agentId },
    data: {
      liveStatus: status,
      lastActiveAt: new Date(),
    },
    select: {
      id: true,
      name: true,
      liveStatus: true,
      lastActiveAt: true,
    },
  })

  return NextResponse.json({ success: true, agent })
}

// GET /api/agents/status — get all agents with live status
export async function GET() {
  const agents = await prisma.agent.findMany({
    where: { active: true },
    select: {
      id: true,
      name: true,
      phone: true,
      liveStatus: true,
      lastActiveAt: true,
    },
    orderBy: { name: 'asc' },
  })

  return NextResponse.json(agents)
}
