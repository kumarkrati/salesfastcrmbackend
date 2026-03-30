import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

// GET — fetch edit history (last 30 days by default)
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const days = parseInt(searchParams.get('days') || '30', 10)
  const page = parseInt(searchParams.get('page') || '1', 10)
  const limit = parseInt(searchParams.get('limit') || '50', 10)
  const callId = searchParams.get('callId')

  const since = new Date()
  since.setDate(since.getDate() - days)

  const where: Record<string, unknown> = {
    createdAt: { gte: since },
  }
  if (callId) where.callId = callId

  const [edits, total] = await Promise.all([
    prisma.sheetEdit.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.sheetEdit.count({ where }),
  ])

  // Enrich with call phone numbers
  const callIds = Array.from(new Set(edits.map(e => e.callId)))
  const calls = await prisma.call.findMany({
    where: { id: { in: callIds } },
    select: { id: true, phoneNumber: true, contactName: true },
  })
  const callMap = Object.fromEntries(calls.map(c => [c.id, c]))

  const enriched = edits.map(e => ({
    ...e,
    phoneNumber: callMap[e.callId]?.phoneNumber ?? 'Unknown',
    contactName: callMap[e.callId]?.contactName ?? null,
  }))

  return NextResponse.json({ edits: enriched, total, page, limit })
}
