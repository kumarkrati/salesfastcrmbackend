import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { transcribeAudio, analyzeSentiment } from '@/lib/sarvam'
import { basename } from 'path'

// POST /api/calls/transcribe — transcribe + analyze a call
export async function POST(req: NextRequest) {
  const { callId } = await req.json()

  if (!callId) {
    return NextResponse.json({ error: 'callId required' }, { status: 400 })
  }

  const call = await prisma.call.findUnique({ where: { id: callId } })
  if (!call) {
    return NextResponse.json({ error: 'Call not found' }, { status: 404 })
  }
  if (!call.recordingPath) {
    return NextResponse.json({ error: 'No recording uploaded' }, { status: 400 })
  }

  // Update status
  await prisma.call.update({ where: { id: callId }, data: { status: 'transcribing' } })

  try {
    // Transcribe
    const fileName = basename(call.recordingPath)
    const result = await transcribeAudio(call.recordingPath, fileName)

    // Build diarized text
    let fullTranscript = result.transcript
    if (result.diarizedEntries.length > 0) {
      fullTranscript = result.diarizedEntries
        .map((e) => `${e.speakerId === '0' ? 'Agent' : 'Customer'}: ${e.transcript}`)
        .join('\n')
    }

    // Analyze sentiment per speaker
    const agentText = result.diarizedEntries
      .filter((e) => e.speakerId === '0')
      .map((e) => e.transcript)
      .join(' ')
    const customerText = result.diarizedEntries
      .filter((e) => e.speakerId !== '0')
      .map((e) => e.transcript)
      .join(' ')

    const [agentSentiment, customerSentiment] = await Promise.all([
      agentText ? analyzeSentiment(agentText, 'sales agent') : null,
      customerText ? analyzeSentiment(customerText, 'customer') : null,
    ])

    // Determine overall lead score from customer sentiment
    const leadScore = customerSentiment?.leadScore || 'neutral'
    const summary = customerSentiment?.summary || agentSentiment?.summary || ''

    // Save
    const updated = await prisma.call.update({
      where: { id: callId },
      data: {
        transcription: fullTranscript,
        sentiment: JSON.parse(JSON.stringify({
          agent: agentSentiment,
          customer: customerSentiment,
          diarizedEntries: result.diarizedEntries,
          language: result.language,
        })),
        leadScore,
        summary,
        status: 'completed',
      },
    })

    return NextResponse.json(updated)
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unknown error'
    await prisma.call.update({
      where: { id: callId },
      data: { status: 'failed', summary: `Error: ${msg}` },
    })
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
