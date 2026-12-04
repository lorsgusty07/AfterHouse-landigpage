import { type AsistenteInput, type PackageId, isIndividualPackage } from '@/lib/entradas'

export type TicketPdfData = {
  codigoQr: string
  qrDataUrl: string
  tipo: PackageId
  tipoNombre: string
  cantidadEntradas: number
  totalPersonas: number
  precioTotal: number
  nombreTitular: string
  asistentes: AsistenteInput[]
}

export async function downloadTicketPdf(data: TicketPdfData): Promise<void> {
  const { jsPDF } = await import('jspdf')

  const rows = Math.ceil(data.asistentes.length / 2)
  const width = 210
  const height = Math.max(122, 92 + rows * 9.5)

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [width, height],
  })

  // Fondo exterior verde pino oscuro
  doc.setFillColor(5, 25, 18) // #051912
  doc.rect(0, 0, width, height, 'F')

  // Margen de la entrada
  const m = 6
  const cardX = m
  const cardY = m
  const cardW = width - m * 2
  const cardH = height - m * 2
  const stubX = 144

  // Cuerpo principal de la entrada (verde pino profundo)
  doc.setFillColor(9, 36, 27) // #09241b
  doc.roundedRect(cardX, cardY, cardW, cardH, 5, 5, 'F')

  // Fondo del talón derecho (verde esmeralda #075039)
  doc.setFillColor(7, 80, 57) // #075039
  doc.roundedRect(stubX, cardY, cardX + cardW - stubX, cardH, 5, 5, 'F')
  doc.rect(stubX, cardY, 5, cardH, 'F')

  // Borde exterior dorado sutil
  doc.setDrawColor(198, 160, 92)
  doc.setLineWidth(0.5)
  doc.roundedRect(cardX, cardY, cardW, cardH, 5, 5, 'S')

  // Franja superior roja carmesí (#B5122A)
  doc.setFillColor(181, 18, 42) // #B5122A
  doc.roundedRect(cardX + 0.3, cardY + 0.3, stubX - cardX - 0.3, 3.2, 2, 2, 'F')
  doc.rect(cardX + 0.3, cardY + 2, stubX - cardX - 0.3, 1.5, 'F')

  // Línea perforada vertical + muescas de ticket
  doc.setDrawColor(226, 190, 118)
  doc.setLineWidth(0.45)
  doc.setLineDashPattern([2.2, 2.2], 0)
  doc.line(stubX, cardY + 5, stubX, cardY + cardH - 5)
  doc.setLineDashPattern([], 0)

  // Muescas semicirculares superior e inferior
  doc.setFillColor(5, 25, 18)
  doc.circle(stubX, cardY, 4.2, 'F')
  doc.circle(stubX, cardY + cardH, 4.2, 'F')

  // ───────── SECCIÓN IZQUIERDA (DETALLES) ─────────
  const leftX = cardX + 9

  // Monograma AH en rojo carmesí
  doc.setFillColor(181, 18, 42) // #B5122A
  doc.roundedRect(leftX, cardY + 8, 9.5, 9.5, 1.5, 1.5, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('AH', leftX + 4.75, cardY + 14.1, { align: 'center' })

  doc.setTextColor(226, 190, 118) // #e2be76
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.text('AFTER HOURS  ·  EDICIÓN NAVIDAD  ·  ENTRADA OFICIAL', leftX + 12.5, cardY + 11.6)

  doc.setTextColor(170, 194, 184)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.text('Sábado 12 de Diciembre  ·  9:00 PM  ·  Hacienda Nápoles, Socabaya', leftX + 12.5, cardY + 16.1)

  // Título del evento
  doc.setTextColor(247, 244, 239)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.text('CHOCOLATADA ALCOHÓLICA', leftX, cardY + 28.5)

  // Franja de resumen de tipo + monto
  const pillY = cardY + 33
  const pillW = stubX - leftX - 7
  doc.setFillColor(7, 56, 40)
  doc.setDrawColor(19, 102, 74)
  doc.setLineWidth(0.35)
  doc.roundedRect(leftX, pillY, pillW, 16.5, 2.5, 2.5, 'FD')

  const cantidadLabel = isIndividualPackage(data.tipo)
    ? `${data.cantidadEntradas} ${data.cantidadEntradas === 1 ? 'Entrada' : 'Entradas'}`
    : `${data.tipoNombre} (${data.totalPersonas} pers.)`

  doc.setTextColor(226, 190, 118)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.text('TIPO DE ENTRADA', leftX + 4, pillY + 5.2)
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(11)
  doc.text(data.tipoNombre.toUpperCase(), leftX + 4, pillY + 12.2)

  doc.setTextColor(226, 190, 118)
  doc.setFontSize(7)
  doc.text('CANTIDAD / AFORO', leftX + 54, pillY + 5.2)
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(10.5)
  doc.text(cantidadLabel, leftX + 54, pillY + 12.2)

  doc.setTextColor(226, 190, 118)
  doc.setFontSize(7)
  doc.text('TOTAL PAGADO', leftX + pillW - 4, pillY + 5.2, { align: 'right' })
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(12)
  doc.text(`S/. ${data.precioTotal}`, leftX + pillW - 4, pillY + 12.2, { align: 'right' })

  // Comprador / Titular del pago
  const buyerY = pillY + 23
  doc.setTextColor(157, 180, 170)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.text('COMPRADO POR (TITULAR DEL PAGO)', leftX, buyerY)
  doc.setTextColor(247, 244, 239)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10.5)
  doc.text(`${data.nombreTitular}  ·  Yape verificado`, leftX, buyerY + 5.2)

  // Línea separadora sutil
  doc.setDrawColor(23, 61, 47)
  doc.setLineWidth(0.25)
  doc.line(leftX, buyerY + 8.5, stubX - 7, buyerY + 8.5)

  // Lista de asistentes en 2 columnas
  const listTitleY = buyerY + 13.5
  doc.setTextColor(226, 190, 118)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.2)
  doc.text(`ASISTENTES REGISTRADOS (${data.asistentes.length})`, leftX, listTitleY)

  const colW = (stubX - leftX - 10) / 2
  data.asistentes.forEach((a, idx) => {
    const col = idx % 2
    const row = Math.floor(idx / 2)
    const x = leftX + col * (colW + 4)
    const y = listTitleY + 5.8 + row * 9.2

    const fullName = `${a.nombres} ${a.apellidos}`.trim()
    const clippedName = fullName.length > 26 ? `${fullName.slice(0, 25)}…` : fullName

    doc.setTextColor(247, 244, 239)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8.2)
    doc.text(`${String(idx + 1).padStart(2, '0')}. ${clippedName}`, x, y)

    doc.setTextColor(157, 180, 170)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7)
    doc.text(`DNI ${a.dni}`, x + 5.5, y + 3.6)
  })

  // ───────── SECCIÓN DERECHA (TALÓN QR) ─────────
  const stubCenterX = stubX + (cardX + cardW - stubX) / 2

  doc.setTextColor(247, 236, 206)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.text('PASE DE INGRESO', stubCenterX, cardY + 13, { align: 'center' })

  // Tarjeta blanca para el QR
  const qrSize = 44
  const qrBoxSize = 50
  const qrBoxX = stubCenterX - qrBoxSize / 2
  const qrBoxY = cardY + 17.5

  doc.setFillColor(255, 255, 255)
  doc.roundedRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 3.5, 3.5, 'F')
  doc.addImage(data.qrDataUrl, 'PNG', qrBoxX + 3, qrBoxY + 3, qrSize, qrSize)

  // Código único debajo del QR
  doc.setTextColor(226, 190, 118)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(6.5)
  doc.text('CÓDIGO ÚNICO', stubCenterX, qrBoxY + qrBoxSize + 6.5, { align: 'center' })

  doc.setTextColor(255, 255, 255)
  doc.setFont('courier', 'bold')
  doc.setFontSize(7.2)
  doc.text(data.codigoQr, stubCenterX, qrBoxY + qrBoxSize + 11.2, { align: 'center', maxWidth: 52 })

  // Etiqueta de personas permitidas en rojo carmesí
  const admitY = cardY + cardH - 17
  doc.setFillColor(181, 18, 42) // #B5122A
  doc.roundedRect(stubCenterX - 24, admitY, 48, 8.5, 4, 4, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text(
    `ADMITE ${data.totalPersonas} ${data.totalPersonas === 1 ? 'PERSONA' : 'PERSONAS'}`,
    stubCenterX,
    admitY + 5.6,
    { align: 'center' }
  )

  doc.setTextColor(214, 228, 222)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.2)
  doc.text('VÁLIDO PARA UN SOLO INGRESO', stubCenterX, cardY + cardH - 4.5, { align: 'center' })

  doc.save(`entrada-${data.codigoQr}.pdf`)
}
