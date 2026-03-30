import { prisma } from '@/lib/prisma'

const SARVAM_BASE_URL = 'https://api.sarvam.ai'
const SARVAM_CHAT_URL = 'https://api.sarvam.ai/v1/chat/completions'

async function getSarvamApiKey(): Promise<string> {
  try {
    const config = await prisma.appConfig.findUnique({ where: { key: 'sarvam_api_key' } })
    if (config?.value) return config.value
  } catch {
    // DB not ready, fall back
  }
  return process.env.SARVAM_API_KEY || ''
}

interface TranscriptionResult {
  transcript: string
  language: string
  diarizedEntries: { transcript: string; startTime: number; endTime: number; speakerId: string }[]
}

interface SentimentResult {
  leadScore: string
  sentiment: string
  intent: string
  summary: string
  keySignals: string[]
}

export async function transcribeAudio(filePath: string, fileName: string): Promise<TranscriptionResult> {
  const fs = await import('fs')
  const path = await import('path')
  const apiKey = await getSarvamApiKey()

  const headers = {
    'api-subscription-key': apiKey,
    'Content-Type': 'application/json',
  }

  // Step 1: Create job
  const createRes = await fetch(`${SARVAM_BASE_URL}/speech-to-text/job/v1`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      job_parameters: {
        language_code: 'hi-IN',
        model: 'saaras:v3',
        mode: 'codemix',
        with_timestamps: true,
        with_diarization: true,
        num_speakers: 2,
      },
    }),
  })

  if (!createRes.ok) throw new Error(`Create job failed: ${await createRes.text()}`)
  const { job_id: jobId } = await createRes.json()

  // Step 2: Get upload URL
  const uploadUrlRes = await fetch(`${SARVAM_BASE_URL}/speech-to-text/job/v1/upload-files`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ job_id: jobId, files: [fileName] }),
  })

  if (!uploadUrlRes.ok) throw new Error(`Upload URL failed: ${await uploadUrlRes.text()}`)
  const uploadJson = await uploadUrlRes.json()
  const fileUploadUrl = uploadJson.upload_urls[fileName].file_url

  // Step 3: Upload file
  const fileBytes = fs.readFileSync(filePath)
  const ext = path.extname(fileName).replace('.', '').toLowerCase()
  const contentType = getContentType(ext)

  const uploadRes = await fetch(fileUploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType, 'x-ms-blob-type': 'BlockBlob' },
    body: fileBytes,
  })

  if (!uploadRes.ok && uploadRes.status !== 201) {
    throw new Error(`Upload failed: ${await uploadRes.text()}`)
  }

  // Step 4: Start job
  const startRes = await fetch(`${SARVAM_BASE_URL}/speech-to-text/job/v1/${jobId}/start`, {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  })

  if (!startRes.ok) throw new Error(`Start job failed: ${await startRes.text()}`)

  // Step 5: Poll for completion
  let jobState = 'Pending'
  let statusJson: Record<string, unknown> = {}
  let pollCount = 0

  while (jobState !== 'Completed' && jobState !== 'Failed') {
    await new Promise((r) => setTimeout(r, 5000))
    pollCount++

    const statusRes = await fetch(`${SARVAM_BASE_URL}/speech-to-text/job/v1/${jobId}/status`, {
      headers: { 'api-subscription-key': apiKey },
    })

    if (!statusRes.ok) throw new Error(`Status check failed: ${await statusRes.text()}`)
    statusJson = await statusRes.json()
    jobState = statusJson.job_state as string

    if (pollCount > 120) throw new Error('Transcription timed out after 10 minutes')
  }

  if (jobState === 'Failed') {
    throw new Error(`Transcription failed: ${(statusJson as Record<string, unknown>).error_message || 'Unknown'}`)
  }

  // Step 6: Get output file
  const jobDetails = (statusJson.job_details as Array<Record<string, unknown>>) || []
  if (!jobDetails.length) throw new Error('No results returned')
  const outputs = (jobDetails[0].outputs as Array<Record<string, unknown>>) || []
  if (!outputs.length) throw new Error('No output files')
  const outputFileName = outputs[0].file_name as string

  // Step 7: Get download URL
  const downloadUrlRes = await fetch(`${SARVAM_BASE_URL}/speech-to-text/job/v1/download-files`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ job_id: jobId, files: [outputFileName] }),
  })

  if (!downloadUrlRes.ok) throw new Error(`Download URL failed: ${await downloadUrlRes.text()}`)
  const downloadJson = await downloadUrlRes.json()
  const downloadUrl = downloadJson.download_urls[outputFileName].file_url

  // Step 8: Download result
  const resultRes = await fetch(downloadUrl)
  if (!resultRes.ok) throw new Error('Failed to download results')
  const resultJson = await resultRes.json()

  const transcript = (resultJson.transcript as string) || ''
  const language = (resultJson.language_code as string) || 'unknown'
  const diarizedEntries: TranscriptionResult['diarizedEntries'] = []

  if (resultJson.diarized_transcript) {
    const entries = resultJson.diarized_transcript.entries || []
    for (const entry of entries) {
      diarizedEntries.push({
        transcript: (entry.transcript || '').trim(),
        startTime: entry.start_time_seconds || 0,
        endTime: entry.end_time_seconds || 0,
        speakerId: entry.speaker_id || '0',
      })
    }
  }

  return { transcript: transcript.trim(), language, diarizedEntries }
}

async function getSentimentKeywords(): Promise<{ positive: string; negative: string; industry: string } | null> {
  try {
    const config = await prisma.appConfig.findUnique({ where: { key: 'sentiment_keywords' } })
    if (config?.value) {
      return JSON.parse(config.value)
    }
  } catch {
    // not configured
  }
  return null
}

export async function analyzeSentiment(
  text: string,
  speakerRole: string
): Promise<SentimentResult> {
  const apiKey = await getSarvamApiKey()
  const keywords = await getSentimentKeywords()

  let keywordsContext = ''
  if (keywords) {
    const parts: string[] = []
    if (keywords.positive) parts.push(`Positive/buying signals to watch for: ${keywords.positive}`)
    if (keywords.negative) parts.push(`Negative/rejection signals to watch for: ${keywords.negative}`)
    if (keywords.industry) parts.push(`Industry/product terms to understand: ${keywords.industry}`)
    if (parts.length > 0) {
      keywordsContext = `\n\nIMPORTANT domain-specific context:\n${parts.join('\n')}\n\nUse these keywords to improve accuracy of lead_score, sentiment, intent, and key_signals detection.`
    }
  }

  const res = await fetch(SARVAM_CHAT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-subscription-key': apiKey,
    },
    body: JSON.stringify({
      model: 'sarvam-m',
      messages: [
        {
          role: 'system',
          content: `You are a call center analytics AI for a billing software sales team (BillingFast/SaleFast).
Analyze the following transcript from a ${speakerRole} in a sales call.${keywordsContext}

Respond ONLY with valid JSON in this exact format, nothing else:
{
  "lead_score": "hot" or "warm" or "cold" or "neutral",
  "sentiment": "positive" or "negative" or "neutral" or "angry" or "interested",
  "intent": one of ["buying", "interested", "asking_price", "objection", "delay", "rejection", "complaint", "feature_inquiry", "greeting", "neutral"],
  "summary": "one line summary in English of what the speaker said/wants",
  "key_signals": ["list", "of", "key", "phrases"]
}`,
        },
        { role: 'user', content: text },
      ],
      temperature: 0.1,
      max_tokens: 500,
    }),
  })

  if (!res.ok) {
    return { leadScore: 'neutral', sentiment: 'neutral', intent: 'neutral', summary: '', keySignals: [] }
  }

  const json = await res.json()
  const content = json.choices?.[0]?.message?.content || ''

  try {
    let jsonStr = content.trim()
    if (jsonStr.includes('```')) {
      const match = jsonStr.match(/```(?:json)?\s*([\s\S]*?)```/)
      if (match) jsonStr = match[1].trim()
    }
    const parsed = JSON.parse(jsonStr)
    return {
      leadScore: parsed.lead_score || 'neutral',
      sentiment: parsed.sentiment || 'neutral',
      intent: parsed.intent || 'neutral',
      summary: parsed.summary || '',
      keySignals: parsed.key_signals || [],
    }
  } catch {
    return { leadScore: 'neutral', sentiment: 'neutral', intent: 'neutral', summary: '', keySignals: [] }
  }
}

function getContentType(ext: string): string {
  const map: Record<string, string> = {
    mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav',
    ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac',
    aac: 'audio/aac', amr: 'audio/amr', '3gp': 'audio/3gpp',
  }
  return map[ext] || 'audio/mpeg'
}
