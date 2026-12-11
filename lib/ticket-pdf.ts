export type GuestTicketPdfData = {
  codigoQr: string
  qrDataUrl: string
  nombres: string
  apellidos: string
  dni: string
  telefono: string
}

export async function downloadTicketPdf(data: GuestTicketPdfData): Promise<void> {
  const { jsPDF } = await import('jspdf')

  const width = 210
  const height = 112

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [width, height],
  })

  // Fondo exterior verde pino oscuro
  doc.setFillColor(5, 25, 18) // #051912
  doc.rect(0, 0, width, height, 'F')

  const m = 6
  const cardX = m
  const cardY = m
  const cardW = width - m * 2
  const cardH = height - m * 2
  const stubX = 144

  // Cuerpo principal de la entrada
  doc.setFillColor(9, 36, 27) // #09241b
  doc.roundedRect(cardX, cardY, cardW, cardH, 5, 5, 'F')

  // Talón derecho (#075039)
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

  // Línea perforada vertical + muescas
  doc.setDrawColor(226, 190, 118)
  doc.setLineWidth(0.45)
  doc.setLineDashPattern([2.2, 2.2], 0)
  doc.line(stubX, cardY + 5, stubX, cardY + cardH - 5)
  doc.setLineDashPattern([], 0)

  doc.setFillColor(5, 25, 18)
  doc.circle(stubX, cardY, 4.2, 'F')
  doc.circle(stubX, cardY + cardH, 4.2, 'F')

  // ───────── SECCIÓN IZQUIERDA ─────────
  const leftX = cardX + 9

  // Monograma G
  doc.setFillColor(181, 18, 42)
  doc.roundedRect(leftX, cardY + 8, 9.5, 9.5, 1.5, 1.5, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.text('G', leftX + 4.75, cardY + 14.3, { align: 'center' })

  doc.setTextColor(226, 190, 118)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.text('CELEBRACIÓN ESPECIAL  ·  PASE OFICIAL DE INVITADO', leftX + 12.5, cardY + 11.6)

  doc.setTextColor(170, 194, 184)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.text('Sábado 12 de Diciembre  ·  8:00 PM  ·  Hacienda Nápoles, Socabaya', leftX + 12.5, cardY + 16.1)

  // Título
  doc.setTextColor(247, 244, 239)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.text('CUMPLEAÑOS DE GUSTAVO', leftX, cardY + 29)

  // Franja de detalles del evento
  const pillY = cardY + 34.5
  const pillW = stubX - leftX - 7
  doc.setFillColor(7, 56, 40)
  doc.setDrawColor(19, 102, 74)
  doc.setLineWidth(0.35)
  doc.roundedRect(leftX, pillY, pillW, 16.5, 2.5, 2.5, 'FD')

  doc.setTextColor(226, 190, 118)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.text('TIPO DE ENTRADA', leftX + 4, pillY + 5.2)
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(10.5)
  doc.text('INVITADO REGISTRADO', leftX + 4, pillY + 12.2)

  doc.setTextColor(226, 190, 118)
  doc.setFontSize(7)
  doc.text('EN LA FIESTA', leftX + 58, pillY + 5.2)
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(10)
  doc.text('Juegos & DJ en vivo', leftX + 58, pillY + 12.2)

  doc.setTextColor(226, 190, 118)
  doc.setFontSize(7)
  doc.text('INGRESO', leftX + pillW - 4, pillY + 5.2, { align: 'right' })
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(11.5)
  doc.text('GRATIS', leftX + pillW - 4, pillY + 12.2, { align: 'right' })

  // Datos del invitado
  const guestY = pillY + 24
  doc.setTextColor(226, 190, 118)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.2)
  doc.text('INVITADO CONFIRMADO', leftX, guestY)

  const fullName = `${data.nombres} ${data.apellidos}`.trim()
  doc.setTextColor(247, 244, 239)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13.5)
  doc.text(fullName.length > 38 ? `${fullName.slice(0, 37)}…` : fullName, leftX, guestY + 7)

  doc.setTextColor(170, 194, 184)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text(`DNI: ${data.dni}   ·   Celular: ${data.telefono}`, leftX, guestY + 13.5)

  doc.setTextColor(130, 158, 146)
  doc.setFontSize(7)
  doc.text('Presenta este pase en la entrada de Hacienda Nápoles el sábado 12 de diciembre desde las 8:00 PM.', leftX, cardY + cardH - 6)

  // ───────── SECCIÓN DERECHA (TALÓN QR) ─────────
  const stubCenterX = stubX + (cardX + cardW - stubX) / 2

  doc.setTextColor(247, 236, 206)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.text('PASE DE INGRESO', stubCenterX, cardY + 12, { align: 'center' })

  const qrSize = 42
  const qrBoxSize = 48
  const qrBoxX = stubCenterX - qrBoxSize / 2
  const qrBoxY = cardY + 16

  doc.setFillColor(255, 255, 255)
  doc.roundedRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 3.5, 3.5, 'F')
  doc.addImage(data.qrDataUrl, 'PNG', qrBoxX + 3, qrBoxY + 3, qrSize, qrSize)

  doc.setTextColor(226, 190, 118)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(6.5)
  doc.text('CÓDIGO ÚNICO', stubCenterX, qrBoxY + qrBoxSize + 6, { align: 'center' })

  doc.setTextColor(255, 255, 255)
  doc.setFont('courier', 'bold')
  doc.setFontSize(7.2)
  doc.text(data.codigoQr, stubCenterX, qrBoxY + qrBoxSize + 10.5, { align: 'center', maxWidth: 52 })

  const admitY = cardY + cardH - 16
  doc.setFillColor(181, 18, 42)
  doc.roundedRect(stubCenterX - 24, admitY, 48, 8.5, 4, 4, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.text('ADMITE 1 PERSONA', stubCenterX, admitY + 5.6, { align: 'center' })

  doc.setTextColor(214, 228, 222)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.2)
  doc.text('ENTRADA PERSONAL E INTRANSFERIBLE', stubCenterX, cardY + cardH - 4, { align: 'center' })

  doc.save(`pase-cumple-gustavo-${data.codigoQr}.pdf`)
}
