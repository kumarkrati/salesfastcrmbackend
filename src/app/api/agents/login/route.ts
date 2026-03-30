import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

// POST /api/agents/login — authenticate agent by name + password (for Flutter app)
export async function POST(req: NextRequest) {
  const body = await req.json()
  const { name, password } = body

  if (!name || !password) {
    return NextResponse.json({ error: 'Name and password are required' }, { status: 400 })
  }

  const agent = await prisma.agent.findFirst({
    where: { name, active: true },
  })

  if (!agent) {
    return NextResponse.json({ error: 'Agent not found' }, { status: 404 })
  }

  if (agent.password !== password) {
    return NextResponse.json({ error: 'Invalid password' }, { status: 401 })
  }

  // Update last active and set to idle on login
  await prisma.agent.update({
    where: { id: agent.id },
    data: { lastActiveAt: new Date(), liveStatus: 'idle' },
  })

  // Fetch app config to send to mobile app
  const config: Record<string, string> = {}
  try {
    const configs = await prisma.appConfig.findMany()
    for (const c of configs) {
      config[c.key] = c.value
    }
  } catch {
    // AppConfig table may not exist yet
  }

  // Fallback to env vars
  if (!config['sarvam_api_key'] && process.env.SARVAM_API_KEY) {
    config['sarvam_api_key'] = process.env.SARVAM_API_KEY
  }

  return NextResponse.json({
    success: true,
    agent: {
      id: agent.id,
      name: agent.name,
      phone: agent.phone,
      simSlot: agent.simSlot,
      deviceId: agent.deviceId,
    },
    config,
  })
}
