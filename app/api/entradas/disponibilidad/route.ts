import { NextResponse } from 'next/server'
import { rtdbGet } from '@/lib/firebase'
import { type EntradaRecord, getTicketAvailability } from '@/lib/entradas'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const existing = await rtdbGet<Record<string, EntradaRecord>>('entrada')
    const now = Date.now()
    const disponibilidad = getTicketAvailability(existing, now)
    return NextResponse.json({ ok: true, disponibilidad, serverNow: now })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al consultar disponibilidad.'
    return NextResponse.json({ ok: false, error: message }, { status: 500 })
  }
}
