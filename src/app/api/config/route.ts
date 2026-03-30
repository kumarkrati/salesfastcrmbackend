import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

// GET /api/config — return app config for mobile app
export async function GET() {
  try {
    const configs = await prisma.appConfig.findMany()
    const configMap: Record<string, string> = {}
    for (const c of configs) {
      configMap[c.key] = c.value
    }

    // Fallback to env var if not in database
    if (!configMap['sarvam_api_key'] && process.env.SARVAM_API_KEY) {
      configMap['sarvam_api_key'] = process.env.SARVAM_API_KEY
    }

    return NextResponse.json({ config: configMap })
  } catch {
    // If AppConfig table doesn't exist yet, fall back to env vars
    const configMap: Record<string, string> = {}
    if (process.env.SARVAM_API_KEY) {
      configMap['sarvam_api_key'] = process.env.SARVAM_API_KEY
    }
    return NextResponse.json({ config: configMap })
  }
}

// POST /api/config — update config from dashboard admin
export async function POST(req: NextRequest) {
  const body = await req.json()
  const { key, value } = body

  if (!key) {
    return NextResponse.json({ error: 'Key is required' }, { status: 400 })
  }

  try {
    const config = await prisma.appConfig.upsert({
      where: { key },
      update: { value: value ?? '' },
      create: { key, value: value ?? '', label: key },
    })

    return NextResponse.json({ success: true, config })
  } catch {
    return NextResponse.json({ error: 'Failed to update config' }, { status: 500 })
  }
}
