import { NextResponse } from 'next/server'
import { isAdminAuthenticated } from '@/lib/admin-auth'
import { rtdbGet } from '@/lib/firebase'
import { CUMPLE_CONFIG_NODE, CUMPLE_NODE, type CumpleConfig, type InvitadoRecord } from '@/lib/cumple'

export const dynamic = 'force-dynamic'

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ ok: false, error: 'No autorizado.' }, { status: 401 })
  }

  try {
    const [raw, config] = await Promise.all([
      rtdbGet<Record<string, InvitadoRecord>>(CUMPLE_NODE),
      rtdbGet<CumpleConfig>(CUMPLE_CONFIG_NODE),
    ])
    const items = raw
      ? Object.entries(raw)
          .filter(([, data]) => Boolean(data))
          .map(([id, data]) => ({ id, ...data }))
          .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      : []

    const totalRegistrados = items.length
    const totalEscaneados = items.filter(i => i.escaneado).length

    return NextResponse.json({
      ok: true,
      mostrarLista: config?.mostrarLista ?? true,
      stats: {
        totalRegistrados,
        totalEscaneados,
        totalPendientes: Math.max(0, totalRegistrados - totalEscaneados),
      },
      invitados: items,
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al cargar invitados.'
    return NextResponse.json({ ok: false, error: message }, { status: 500 })
  }
}
