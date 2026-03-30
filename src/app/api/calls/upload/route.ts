import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { writeFile, mkdir } from 'fs/promises'
import { join } from 'path'
import { v4 as uuidv4 } from 'uuid'
import { gunzipSync } from 'zlib'

export const dynamic = 'force-dynamic'

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads'

// POST /api/calls/upload — upload a recording for a call
export async function POST(req: NextRequest) {
  const formData = await req.formData()
  const file = formData.get('file') as File | null
  const callId = formData.get('callId') as string | null
  const agentId = formData.get('agentId') as string | null
  const phoneNumber = formData.get('phoneNumber') as string | null
  const duration = parseInt((formData.get('duration') as string) || '0')
  const calledAt = formData.get('calledAt') as string | null

  if (!file) {
    return NextResponse.json({ error: 'No file uploaded' }, { status: 400 })
  }

  // Create uploads directory
  await mkdir(UPLOAD_DIR, { recursive: true })

  // Read file bytes
  let bytes = new Uint8Array(await file.arrayBuffer())
  let originalName = file.name

  // Decompress if gzipped
  if (originalName.endsWith('.gz')) {
    try {
      bytes = new Uint8Array(gunzipSync(Buffer.from(bytes)))
      originalName = originalName.replace(/\.gz$/, '')
    } catch {
      // Not actually gzipped, save as-is
    }
  }

  // Save file
  const ext = originalName.split('.').pop() || 'm4a'
  const savedName = `${uuidv4()}.${ext}`
  const filePath = join(UPLOAD_DIR, savedName)
  await writeFile(filePath, bytes)

  // Create or update call record
  let call
  if (callId) {
    call = await prisma.call.update({
      where: { id: callId },
      data: {
        recordingPath: filePath,
        recordingUrl: `/api/calls/upload/${savedName}`,
      },
    })
  } else if (agentId && phoneNumber) {
    call = await prisma.call.create({
      data: {
        agentId,
        phoneNumber,
        duration,
        recordingPath: filePath,
        recordingUrl: `/api/calls/upload/${savedName}`,
        calledAt: calledAt ? new Date(calledAt) : new Date(),
      },
    })
  } else {
    return NextResponse.json(
      { error: 'callId or (agentId + phoneNumber) required' },
      { status: 400 }
    )
  }

  return NextResponse.json({ callId: call.id, recordingUrl: call.recordingUrl }, { status: 201 })
}
