import { NextResponse } from 'next/server'
import { isAdminAuthenticated } from '@/lib/admin-auth'
import { rtdbGet, rtdbPatch } from '@/lib/firebase'
import { CUMPLE_NODE, type InvitadoRecord } from '@/lib/cumple'

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ ok: false, error: 'No autorizado.' }, { status: 401 })
  }

  try {
    const body = (await request.json()) as { codigo?: string }
    const rawCode = (body.codigo || '').trim()
    if (!rawCode) {
      return NextResponse.json({ ok: false, status: 'not_found', message: 'Código vacío.' }, { status: 400 })
    }

    const candidateId = rawCode.replace(/^GUS-/, '').trim()

    let invitadoId: string | null = null
    let invitado: InvitadoRecord | null = null

    if (candidateId && !/[.#$[\]/]/.test(candidateId)) {
      const direct = await rtdbGet<InvitadoRecord>(`${CUMPLE_NODE}/${candidateId}`)
      if (direct) {
        invitadoId = candidateId
        invitado = direct
      }
    }

    if (!invitado) {
      const all = await rtdbGet<Record<string, InvitadoRecord>>(CUMPLE_NODE)
      if (all) {
        const found = Object.entries(all).find(
          ([id, item]) => item?.codigoQr === rawCode || id === rawCode
        )
        if (found) {
          invitadoId = found[0]
          invitado = found[1]
        }
      }
    }

    if (!invitado || !invitadoId) {
      return NextResponse.json(
        { ok: false, status: 'not_found', message: 'Código QR no válido o no registrado en cumple_gustavo.' },
        { status: 404 }
      )
    }

    if (invitado.escaneado) {
      return NextResponse.json({
        ok: false,
        status: 'already_scanned',
        message: 'Este pase ya fue escaneado · el invitado ya ingresó a la fiesta.',
        invitadoId,
        invitado,
      })
    }

    const escaneadoEn = new Date().toISOString()
    await rtdbPatch(`${CUMPLE_NODE}/${invitadoId}`, {
      escaneado: true,
      escaneadoEn,
    })

    return NextResponse.json({
      ok: true,
      status: 'ok',
      message: 'Acceso permitido · Invitado confirmado.',
      invitadoId,
      invitado: { ...invitado, escaneado: true, escaneadoEn },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al escanear el código.'
    return NextResponse.json({ ok: false, status: 'error', message }, { status: 500 })
  }
}
