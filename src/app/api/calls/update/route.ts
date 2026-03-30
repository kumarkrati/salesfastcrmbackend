import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

// Allowed editable fields and their types
const EDITABLE_FIELDS: Record<string, 'string' | 'int' | 'boolean' | 'date'> = {
  contactName: 'string',
  callStatus: 'string',
  interested: 'string',
  shopType: 'string',
  leadScore: 'string',
  rating: 'int',
  comment: 'string',
  followedUp: 'boolean',
  followUpDate: 'date',
}

// PATCH — update a single field on a call and log the edit
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json()
    const { callId, field, value, editedBy, editedById } = body

    if (!callId || !field || editedBy === undefined) {
      return NextResponse.json({ error: 'callId, field, and editedBy are required' }, { status: 400 })
    }

    if (!(field in EDITABLE_FIELDS)) {
      return NextResponse.json({ error: `Field "${field}" is not editable` }, { status: 400 })
    }

    // Get current value
    const call = await prisma.call.findUnique({ where: { id: callId } })
    if (!call) {
      return NextResponse.json({ error: 'Call not found' }, { status: 404 })
    }

    const oldValue = String((call as Record<string, unknown>)[field] ?? '')

    // Cast value to correct type
    let castValue: string | number | boolean | Date | null = value
    const fieldType = EDITABLE_FIELDS[field]
    if (value === '' || value === null || value === undefined) {
      castValue = null
    } else if (fieldType === 'int') {
      castValue = parseInt(value, 10)
      if (isNaN(castValue as number)) castValue = null
    } else if (fieldType === 'boolean') {
      castValue = value === true || value === 'true'
    } else if (fieldType === 'date') {
      castValue = new Date(value)
      if (isNaN(castValue.getTime())) castValue = null
    }

    // Update the call
    await prisma.call.update({
      where: { id: callId },
      data: { [field]: castValue },
    })

    // Log the edit
    await prisma.sheetEdit.create({
      data: {
        callId,
        field,
        oldValue,
        newValue: String(castValue ?? ''),
        editedBy,
        editedById: editedById || null,
      },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error updating call:', error)
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 })
  }
}
