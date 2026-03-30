import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

// POST /api/calls/feedback — agent submits post-call feedback
export async function POST(req: NextRequest) {
  const body = await req.json()
  const { callId, agentId, phoneNumber, callStatus, followedUp, comment, rating, shopType, interested, contactName, calledAt, duration } = body

  // Find or create the call
  let call
  if (callId) {
    call = await prisma.call.update({
      where: { id: callId },
      data: {
        callStatus: callStatus || undefined,
        followedUp: followedUp ?? false,
        comment: comment || undefined,
        rating: rating || undefined,
        shopType: shopType || undefined,
        interested: interested || undefined,
        contactName: contactName || undefined,
      },
    })
  } else if (agentId && phoneNumber) {
    // Find the most recent call for this agent+phone in last 10 minutes
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000)
    const existing = await prisma.call.findFirst({
      where: {
        agentId,
        phoneNumber,
        calledAt: { gte: tenMinAgo },
      },
      orderBy: { calledAt: 'desc' },
    })

    if (existing) {
      call = await prisma.call.update({
        where: { id: existing.id },
        data: {
          callStatus: callStatus || undefined,
          followedUp: followedUp ?? false,
          comment: comment || undefined,
          rating: rating || undefined,
          shopType: shopType || undefined,
          interested: interested || undefined,
          contactName: contactName || undefined,
          ...(duration != null ? { duration } : {}),
        },
      })
    } else {
      // Create new call record with feedback
      call = await prisma.call.create({
        data: {
          agentId,
          phoneNumber,
          contactName: contactName || null,
          callStatus: callStatus || null,
          followedUp: followedUp ?? false,
          comment: comment || null,
          rating: rating || null,
          shopType: shopType || null,
          interested: interested || null,
          duration: duration || 0,
          calledAt: calledAt ? new Date(calledAt) : new Date(),
        },
      })
    }
  } else {
    return NextResponse.json({ error: 'callId or (agentId + phoneNumber) required' }, { status: 400 })
  }

  return NextResponse.json(call)
}
