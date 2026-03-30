import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

const WA_BRIDGE_URL = process.env.WA_BRIDGE_URL || 'http://localhost:3100'

// GET /api/whatsapp — proxy to bridge status + templates
export async function GET(req: NextRequest) {
  const action = req.nextUrl.searchParams.get('action')

  try {
    if (action === 'templates') {
      const res = await fetch(`${WA_BRIDGE_URL}/templates`)
      const data = await res.json()
      return NextResponse.json(data)
    }

    if (action === 'status') {
      const res = await fetch(`${WA_BRIDGE_URL}/status`)
      const data = await res.json()
      return NextResponse.json(data)
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  } catch {
    return NextResponse.json({ error: 'WhatsApp bridge unreachable' }, { status: 503 })
  }
}

// POST /api/whatsapp — proxy send message / manage templates
export async function POST(req: NextRequest) {
  const body = await req.json()
  const { action } = body

  try {
    if (action === 'send') {
      const { phone, message } = body
      if (!phone || !message) {
        return NextResponse.json({ error: 'phone and message required' }, { status: 400 })
      }
      const res = await fetch(`${WA_BRIDGE_URL}/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, message }),
      })
      const data = await res.json()
      if (!res.ok) return NextResponse.json(data, { status: res.status })
      return NextResponse.json(data)
    }

    if (action === 'send-file-url') {
      const { phone, file_url, caption } = body
      if (!phone || !file_url) {
        return NextResponse.json({ error: 'phone and file_url required' }, { status: 400 })
      }
      const res = await fetch(`${WA_BRIDGE_URL}/send-file-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, file_url, caption }),
      })
      const data = await res.json()
      if (!res.ok) return NextResponse.json(data, { status: res.status })
      return NextResponse.json(data)
    }

    // Template CRUD
    if (action === 'create-template') {
      const { name, content, created_by } = body
      if (!name || !content) {
        return NextResponse.json({ error: 'name and content required' }, { status: 400 })
      }
      const res = await fetch(`${WA_BRIDGE_URL}/templates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, content, created_by }),
      })
      const data = await res.json()
      return NextResponse.json(data)
    }

    if (action === 'update-template') {
      const { id, name, content } = body
      if (!id || !name || !content) {
        return NextResponse.json({ error: 'id, name and content required' }, { status: 400 })
      }
      const res = await fetch(`${WA_BRIDGE_URL}/templates/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, content }),
      })
      const data = await res.json()
      return NextResponse.json(data)
    }

    if (action === 'delete-template') {
      const { id } = body
      if (!id) {
        return NextResponse.json({ error: 'id required' }, { status: 400 })
      }
      const res = await fetch(`${WA_BRIDGE_URL}/templates/${id}`, { method: 'DELETE' })
      const data = await res.json()
      return NextResponse.json(data)
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
  } catch {
    return NextResponse.json({ error: 'WhatsApp bridge unreachable' }, { status: 503 })
  }
}
