import { NextResponse } from 'next/server'
import { rtdbGet, rtdbPatch, rtdbPost } from '@/lib/firebase'
import {
  CUMPLE_CONFIG_NODE,
  CUMPLE_NODE,
  type CumpleConfig,
  type InvitadoInput,
  type InvitadoRecord,
  type PublicInvitado,
  findExistingInvitadoDuplicate,
  formatPublicGuestName,
  validateInvitadoInput,
} from '@/lib/cumple'

export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const [raw, config] = await Promise.all([
      rtdbGet<Record<string, InvitadoRecord>>(CUMPLE_NODE),
      rtdbGet<CumpleConfig>(CUMPLE_CONFIG_NODE),
    ])

    const mostrarLista = config?.mostrarLista ?? true
    if (!mostrarLista) {
      return NextResponse.json({
        ok: true,
        mostrarLista: false,
        total: 0,
        invitados: [],
      })
    }

    const sortedAsc = raw
      ? Object.entries(raw)
          .filter(([, v]) => Boolean(v))
          .sort((a, b) => (a[1].timestamp || 0) - (b[1].timestamp || 0))
      : []

    const invitados: PublicInvitado[] = sortedAsc
      .map(([id, item], index) => ({
        id,
        numero: index + 1,
        nombrePublico: formatPublicGuestName(item.nombres || '', item.apellidos || ''),
        creadoEn: item.creadoEn,
        timestamp: item.timestamp || 0,
      }))
      .reverse()

    return NextResponse.json({
      ok: true,
      mostrarLista: true,
      total: invitados.length,
      invitados,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al cargar la lista de invitados.'
    return NextResponse.json({ ok: false, error: message }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<InvitadoInput>

    const formatError = validateInvitadoInput(body)
    if (formatError) {
      return NextResponse.json({ ok: false, error: formatError }, { status: 400 })
    }

    const clean: InvitadoInput = {
      nombres: (body.nombres || '').trim(),
      apellidos: (body.apellidos || '').trim(),
      dni: (body.dni || '').replace(/\D/g, '').slice(0, 8),
      telefono: (body.telefono || '').trim(),
    }

    const existing = await rtdbGet<Record<string, InvitadoRecord>>(CUMPLE_NODE)
    const dupError = findExistingInvitadoDuplicate(clean, existing)
    if (dupError) {
      return NextResponse.json({ ok: false, error: dupError }, { status: 409 })
    }

    const now = Date.now()
    const draft: InvitadoRecord = {
      codigoQr: '',
      escaneado: false,
      escaneadoEn: null,
      nombres: clean.nombres,
      apellidos: clean.apellidos,
      dni: clean.dni,
      telefono: clean.telefono,
      creadoEn: new Date(now).toISOString(),
      timestamp: now,
    }

    const { name: id } = await rtdbPost(CUMPLE_NODE, draft)
    const codigoQr = `GUS-${id}`
    await rtdbPatch(`${CUMPLE_NODE}/${id}`, { codigoQr })

    return NextResponse.json({
      ok: true,
      id,
      codigoQr,
      invitado: { ...draft, codigoQr },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al registrar tu invitación.'
    return NextResponse.json({ ok: false, error: message }, { status: 500 })
  }
}

