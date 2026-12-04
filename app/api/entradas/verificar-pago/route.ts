import { NextResponse } from 'next/server'
import { rtdbGet, rtdbPatch, rtdbPost } from '@/lib/firebase'
import {
  type AsistenteInput,
  type EntradaRecord,
  type MetodoPago,
  PACKAGES_CATALOG,
  type PackageId,
  type PagoYapeRecord,
  type PromotorRecord,
  checkPackageAvailability,
  findExistingDuplicates,
  findInternalDuplicates,
  findMatchingYapePagos,
  findPromotorByCode,
  isIndividualPackage,
  normalizePromoCode,
  validateAsistentesFormat,
} from '@/lib/entradas'

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      tipo?: PackageId
      cantidad?: number
      metodoPago?: MetodoPago
      nombreTitular?: string
      codigoSeguridad?: string
      codigoPromotor?: string
      botellas?: string[]
      asistentes?: AsistenteInput[]
    }

    const tipo = body.tipo
    const cantidad = Number(body.cantidad ?? 1)
    const metodoPago: MetodoPago = body.metodoPago || 'yape'
    const nombreTitular = (body.nombreTitular || '').trim()
    const codigoSeguridad = (body.codigoSeguridad || '').replace(/\D/g, '').slice(0, 3) || null
    const rawPromo = (body.codigoPromotor || '').trim()
    const botellas =
      tipo === 'diamond' && Array.isArray(body.botellas)
        ? body.botellas.map(b => String(b).trim()).filter(Boolean).slice(0, 2)
        : undefined
    const asistentes = body.asistentes ?? []

    if (!tipo || !PACKAGES_CATALOG[tipo]) {
      return NextResponse.json({ ok: false, error: 'Tipo de entrada no válido.' }, { status: 400 })
    }
    if (metodoPago !== 'yape') {
      return NextResponse.json({ ok: false, error: 'Por el momento solo está habilitado el pago con Yape.' }, { status: 400 })
    }
    if (nombreTitular.length < 3) {
      return NextResponse.json({ ok: false, error: 'Ingresa el nombre y apellido del titular que realiza el pago.' }, { status: 400 })
    }

    const formatError = validateAsistentesFormat(tipo, cantidad, asistentes)
    if (formatError) {
      return NextResponse.json({ ok: false, error: formatError }, { status: 400 })
    }

    const internalError = findInternalDuplicates(asistentes)
    if (internalError) {
      return NextResponse.json({ ok: false, error: internalError }, { status: 400 })
    }

    // Validar código de promotor (si fue ingresado)
    let codigoPromotor: string | null = null
    let promotorNombre: string | null = null
    if (rawPromo) {
      const promotores = await rtdbGet<Record<string, PromotorRecord>>('promotores')
      const found = findPromotorByCode(promotores, normalizePromoCode(rawPromo))
      if (!found) {
        return NextResponse.json(
          { ok: false, error: `El código de promotor "${rawPromo}" no existe. Verifícalo o déjalo vacío.` },
          { status: 400 }
        )
      }
      codigoPromotor = found.promotor.codigo
      promotorNombre = found.promotor.nombre
    }

    // Revalidar stock, fechas de preventa y duplicados en Firebase antes de consumir el pago
    const existingEntradas = await rtdbGet<Record<string, EntradaRecord>>('entrada')
    const stockError = checkPackageAvailability(tipo, cantidad, existingEntradas)
    if (stockError) {
      return NextResponse.json({ ok: false, error: stockError }, { status: 409 })
    }

    const existingError = findExistingDuplicates(asistentes, existingEntradas)
    if (existingError) {
      return NextResponse.json({ ok: false, error: existingError }, { status: 409 })
    }

    const pkg = PACKAGES_CATALOG[tipo]
    const isIndividual = isIndividualPackage(tipo)
    const precioTotal = pkg.price * (isIndividual ? cantidad : 1)

    const pagos = await rtdbGet<Record<string, PagoYapeRecord>>('pagos_yape')
    const matchResult = findMatchingYapePagos(pagos, {
      precioTotal,
      nombreTitular,
      codigoSeguridad,
    })

    if (matchResult.status === 'partial') {
      return NextResponse.json(
        {
          ok: false,
          pending: true,
          partial: true,
          montoDetectado: matchResult.montoDetectado,
          faltante: matchResult.faltante,
          pagosDetectados: matchResult.matched.length,
          error: `Detectamos S/. ${matchResult.montoDetectado} de S/. ${precioTotal}. Falta completar S/. ${matchResult.faltante}.`,
        },
        { status: 202 }
      )
    }

    if (matchResult.status === 'none') {
      return NextResponse.json(
        {
          ok: false,
          pending: true,
          partial: false,
          montoDetectado: 0,
          faltante: precioTotal,
          pagosDetectados: 0,
          error: 'Aún no encontramos tu pago. Verifica el monto y el nombre del titular e intenta nuevamente.',
        },
        { status: 404 }
      )
    }

    const matchedIds = matchResult.matched.map(m => m.pagoId)

    // Doble chequeo rápido para confirmar que ninguno de los pagos haya sido usado en paralelo
    const freshPagos = await Promise.all(
      matchedIds.map(id => rtdbGet<PagoYapeRecord>(`pagos_yape/${id}`))
    )
    if (freshPagos.some(p => !p || p.usado === true)) {
      return NextResponse.json(
        { ok: false, pending: true, error: 'Uno de los pagos ya fue procesado. Reintentando verificación...' },
        { status: 409 }
      )
    }

    // Marcar todos los pagos utilizados como usado: true
    await Promise.all(matchedIds.map(id => rtdbPatch(`pagos_yape/${id}`, { usado: true })))

    const now = Date.now()
    const cleanAsistentes: AsistenteInput[] = asistentes.map(a => ({
      nombres: a.nombres.trim(),
      apellidos: a.apellidos.trim(),
      dni: a.dni.trim(),
      telefono: a.telefono.trim(),
      correo: a.correo.trim().toLowerCase(),
    }))

    const draftEntrada: EntradaRecord = {
      codigoQr: '',
      escaneado: false,
      escaneadoEn: null,
      tipo,
      tipoNombre: pkg.name,
      cantidad: isIndividual ? cantidad : 1,
      precioTotal,
      metodoPago,
      pagoId: matchedIds[0],
      pagoIds: matchedIds,
      codigoPromotor,
      promotorNombre,
      ...(botellas && botellas.length > 0 ? { botellas } : {}),
      pagador: {
        nombreTitular,
        codigoSeguridad,
      },
      asistentes: cleanAsistentes,
      creadoEn: new Date(now).toISOString(),
      timestamp: now,
    }

    const { name: entradaId } = await rtdbPost('entrada', draftEntrada)
    const codigoQr = `CA-${entradaId}`
    await rtdbPatch(`entrada/${entradaId}`, { codigoQr })

    return NextResponse.json({
      ok: true,
      entradaId,
      codigoQr,
      entrada: { ...draftEntrada, codigoQr },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Error al verificar el pago.'
    return NextResponse.json({ ok: false, error: message }, { status: 500 })
  }
}

