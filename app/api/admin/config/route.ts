import { NextResponse } from 'next/server'
import { isAdminAuthenticated } from '@/lib/admin-auth'
import { rtdbPatch } from '@/lib/firebase'
import { CUMPLE_CONFIG_NODE } from '@/lib/cumple'

export async function PATCH(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ ok: false, error: 'No autorizado.' }, { status: 401 })
  }

  try {
    const body = (await request.json()) as { mostrarLista?: boolean }
    const mostrarLista = Boolean(body.mostrarLista)
    await rtdbPatch(CUMPLE_CONFIG_NODE, { mostrarLista })
    return NextResponse.json({ ok: true, mostrarLista })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al guardar configuración.'
    return NextResponse.json({ ok: false, error: message }, { status: 500 })
  }
}

