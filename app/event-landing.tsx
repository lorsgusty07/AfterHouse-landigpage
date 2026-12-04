'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { QRCodeCanvas } from 'qrcode.react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  Crown,
  Download,
  FileDown,
  Gem,
  Loader2,
  MapPin,
  Menu,
  Minus,
  Plus,
  RefreshCw,
  Smartphone,
  Ticket,
  X,
} from 'lucide-react'
import {
  type AsistenteInput,
  DIAMOND_BOTTLE_1_OPTIONS,
  DIAMOND_BOTTLE_2_OPTIONS,
  PRESALE_WINDOWS,
  type PackageId,
  type TicketAvailability,
  findInternalDuplicates,
  getPresaleStatus,
  isIndividualPackage,
} from '@/lib/entradas'
import { downloadTicketPdf } from '@/lib/ticket-pdf'

type Package = {
  id: PackageId
  name: string
  title: [string, string]
  kind: string
  price: number
  people: number
  description: string
  perks: string[]
  featured?: boolean
  dateRange?: string
}
type Attendee = { firstName: string; lastName: string; dni: string; phone: string; email: string }
type ModalStep = 'attendees' | 'payment' | 'confirmed'

const INDIVIDUAL_MAX = 10
const PAYMENT_PHONE = '915 989 987'
const PAYMENT_PHONE_RAW = '915989987'

const individualPackages: Package[] = [
  {
    id: 'early_bird',
    name: 'Early Bird',
    title: ['Early', 'Bird'],
    kind: 'Cupo limitado',
    price: 5,
    people: 1,
    description: 'Precio especial de lanzamiento · Solo 30 entradas.',
    perks: ['Acceso al evento', 'DJ en vivo toda la noche', 'Stock limitado a 30 personas'],
  },
  {
    id: 'preventa_1',
    name: 'Preventa 1',
    title: ['Preventa', '01'],
    kind: 'Del 3 al 6 Dic',
    price: 10,
    people: 1,
    dateRange: '3 al 6 de diciembre',
    description: 'Primera etapa de preventa navideña.',
    perks: ['Acceso al evento', 'Válida del 3 al 6 de dic.', 'DJ en vivo y barra abierta'],
  },
  {
    id: 'preventa_2',
    name: 'Preventa 2',
    title: ['Preventa', '02'],
    kind: 'Del 7 al 11 Dic',
    price: 15,
    people: 1,
    dateRange: '7 al 11 de diciembre',
    description: 'Última oportunidad antes de puerta.',
    perks: ['Acceso al evento', 'Válida del 7 al 11 de dic.', 'DJ en vivo y barra abierta'],
  },
  {
    id: 'general',
    name: 'Entrada General',
    title: ['Entrada', 'General'],
    kind: 'Individual',
    price: 20,
    people: 1,
    description: 'Acceso individual disponible en todo momento.',
    perks: ['Acceso al evento', 'DJ en vivo toda la noche', 'Una noche navideña inolvidable'],
  },
]

const boxPackages: Package[] = [
  {
    id: 'platinum',
    name: 'Box Platinum',
    title: ['Box', 'Platinum'],
    kind: 'Experiencia VIP',
    price: 300,
    people: 5,
    description: 'Un espacio privado para vivir la noche juntos.',
    perks: ['5 entradas incluidas', '1 botella de 750 ml a elegir', 'Jägermeister / Bacardi / Smirnoff'],
  },
  {
    id: 'diamond',
    name: 'Box Diamond',
    title: ['Box', 'Diamond'],
    kind: 'Experiencia VIP',
    price: 600,
    people: 10,
    description: 'La experiencia definitiva con 2 botellas a elegir.',
    perks: [
      '10 entradas incluidas',
      '1ra botella: Johnnie Walker Black / Chivas Regal Extra / Flor de Caña Centenario',
      '2da botella: Ron Bacardi / Smirnoff Spicy / Jägermeister',
    ],
  },
]

const packageIcons: Record<PackageId, typeof Ticket> = {
  early_bird: Ticket,
  preventa_1: Ticket,
  preventa_2: Ticket,
  general: Ticket,
  platinum: Crown,
  diamond: Gem,
}

const drinks = [
  { name: 'Jägermeister', bottle: 'Botella 700 ml', mixer: 'Jugo Gloria', price: 170, image: '/jagger.png' },
  { name: 'Vodka Smirnoff', bottle: 'Botella 700 ml', mixer: 'Gaseosa', price: 160, image: '/vodka.png' },
  { name: 'Ron Bacardi', bottle: 'Botella 700 ml', mixer: 'Coca-Cola', price: 160, image: '/bacardi.png' },
]

const tickerItems = ['Chocolatada Alcohólica', 'Edición Navidad', 'Sábado 12 · Diciembre', 'DJ toda la noche', 'Bar premium', 'Boxes VIP', 'Hacienda Nápoles', 'Corcho libre 9–10 PM']

const attendeeFields: { key: keyof Attendee; label: string; type: string; placeholder: string; hint: string; maxLength: number; inputMode?: 'numeric' | 'tel' | 'email'; autoComplete: string }[] = [
  { key: 'firstName', label: 'Nombres', type: 'text', placeholder: 'Nombres', hint: 'Ingresa los nombres', maxLength: 80, autoComplete: 'given-name' },
  { key: 'lastName', label: 'Apellidos', type: 'text', placeholder: 'Apellidos', hint: 'Ingresa los apellidos', maxLength: 80, autoComplete: 'family-name' },
  { key: 'dni', label: 'DNI', type: 'text', placeholder: '8 dígitos', hint: 'El DNI debe tener 8 dígitos', maxLength: 8, inputMode: 'numeric', autoComplete: 'off' },
  { key: 'phone', label: 'Número de teléfono', type: 'tel', placeholder: '999 999 999', hint: 'Mínimo 9 dígitos', maxLength: 15, inputMode: 'tel', autoComplete: 'tel' },
  { key: 'email', label: 'Correo electrónico', type: 'email', placeholder: 'correo@ejemplo.com', hint: 'Correo no válido', maxLength: 120, inputMode: 'email', autoComplete: 'email' },
]

const validators: Record<keyof Attendee, (value: string) => boolean> = {
  firstName: value => value.trim().length >= 2,
  lastName: value => value.trim().length >= 2,
  dni: value => /^\d{8}$/.test(value),
  phone: value => value.replace(/\D/g, '').length >= 9,
  email: value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()),
}

const emptyAttendee = (): Attendee => ({ firstName: '', lastName: '', dni: '', phone: '', email: '' })
const isComplete = (attendee: Attendee) => attendeeFields.every(field => validators[field.key](attendee[field.key]))
const pad = (value: number) => String(value).padStart(2, '0')
const toApiAsistentes = (list: Attendee[]): AsistenteInput[] =>
  list.map(a => ({
    nombres: a.firstName.trim(),
    apellidos: a.lastName.trim(),
    dni: a.dni.trim(),
    telefono: a.phone.trim(),
    correo: a.email.trim().toLowerCase(),
  }))

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="eyebrow"><span />{children}</p>
}

function AttendeeFields({ attendee, showErrors, onChange }: { attendee: Attendee; showErrors: boolean; onChange: (key: keyof Attendee, value: string) => void }) {
  return (
    <div className="form-grid">
      {attendeeFields.map(field => {
        const invalid = showErrors && !validators[field.key](attendee[field.key])
        return (
          <label className={`form-field ${field.key === 'email' ? 'form-field-wide' : ''}`} key={field.key}>
            <span>{field.label}</span>
            <input
              className={invalid ? 'is-invalid' : undefined}
              aria-invalid={invalid}
              type={field.type}
              value={attendee[field.key]}
              placeholder={field.placeholder}
              maxLength={field.maxLength}
              inputMode={field.inputMode}
              autoComplete={field.autoComplete}
              onChange={event => onChange(field.key, event.target.value)}
            />
            {invalid && <small className="field-hint">{field.hint}</small>}
          </label>
        )
      })}
    </div>
  )
}

function PurchaseModal({
  selected,
  maxQuantity,
  onClose,
  onConfirmed,
}: {
  selected: Package
  maxQuantity: number
  onClose: () => void
  onConfirmed: () => void
}) {
  const isIndividual = isIndividualPackage(selected.id)
  const effectiveMax = Math.max(1, Math.min(INDIVIDUAL_MAX, maxQuantity))
  const [step, setStep] = useState<ModalStep>('attendees')
  const [quantity, setQuantity] = useState(1)
  const [attendees, setAttendees] = useState<Attendee[]>(() => Array.from({ length: selected.people }, emptyAttendee))
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const [revealed, setRevealed] = useState<number[]>([])
  const [error, setError] = useState('')
  const [validating, setValidating] = useState(false)

  // Promotor (opcional)
  const [codigoPromotor, setCodigoPromotor] = useState('')
  const [promotorValidado, setPromotorValidado] = useState<{ codigo: string; nombre: string } | null>(null)

  // Botellas para Box Diamond
  const isDiamond = selected.id === 'diamond'
  const [botella1, setBotella1] = useState<string>(DIAMOND_BOTTLE_1_OPTIONS[0])
  const [botella2, setBotella2] = useState<string>(DIAMOND_BOTTLE_2_OPTIONS[0])

  // Paso de pago
  const [nombreTitular, setNombreTitular] = useState('')
  const [codigoSeguridad, setCodigoSeguridad] = useState('')
  const [copiedPhone, setCopiedPhone] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [notFoundNotice, setNotFoundNotice] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [maxAttemptsState, setMaxAttemptsState] = useState(10)
  const [montoDetectado, setMontoDetectado] = useState(0)
  const [pagosDetectados, setPagosDetectados] = useState(0)
  const cancelVerifyRef = useRef(false)

  // Confirmación
  const [codigoQr, setCodigoQr] = useState('')
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const qrWrapperRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !verifying) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      cancelVerifyRef.current = true
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose, verifying])

  const multi = attendees.length > 1
  const completeCount = attendees.filter(isComplete).length
  const total = selected.price * (isIndividual ? quantity : 1)
  const summary = isIndividual ? `${quantity}x ${selected.name}` : `${selected.name} · ${selected.people} personas`

  const changeQuantity = (next: number) => {
    const value = Math.min(effectiveMax, Math.max(1, next))
    setQuantity(value)
    setAttendees(current => value > current.length ? [...current, ...Array.from({ length: value - current.length }, emptyAttendee)] : current.slice(0, value))
    setRevealed(current => current.filter(index => index < value))
    setOpenIndex(current => (current !== null && current >= value ? value - 1 : current))
    setError('')
  }

  const updateAttendee = (index: number, key: keyof Attendee, value: string) => {
    const clean = key === 'dni' ? value.replace(/\D/g, '').slice(0, 8) : value
    setAttendees(current => current.map((person, personIndex) => (personIndex === index ? { ...person, [key]: clean } : person)))
  }

  const reveal = (index: number) => setRevealed(current => (current.includes(index) ? current : [...current, index]))

  const goNext = (index: number) => {
    if (!isComplete(attendees[index])) { reveal(index); return }
    setOpenIndex(index + 1 < attendees.length ? index + 1 : null)
  }

  const handleAttendeesSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const firstInvalid = attendees.findIndex(person => !isComplete(person))
    if (firstInvalid !== -1) {
      setRevealed(attendees.map((_, index) => index))
      setOpenIndex(firstInvalid)
      setError(multi ? `Faltan datos del asistente ${pad(firstInvalid + 1)}. Revisa los campos marcados.` : 'Revisa los campos marcados.')
      return
    }

    const apiAsistentes = toApiAsistentes(attendees)
    const internalDup = findInternalDuplicates(apiAsistentes)
    if (internalDup) {
      setError(internalDup)
      return
    }

    setError('')
    setValidating(true)
    try {
      const res = await fetch('/api/entradas/validar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: selected.id,
          cantidad: isIndividual ? quantity : 1,
          codigoPromotor: codigoPromotor.trim() || undefined,
          asistentes: apiAsistentes,
        }),
      })
      const data = (await res.json()) as {
        ok?: boolean
        promotor?: { codigo: string; nombre: string } | null
        error?: string
      }
      if (!res.ok || !data.ok) {
        setError(data.error || 'No se pudieron validar los asistentes.')
        return
      }
      setPromotorValidado(data.promotor ?? null)
      if (!nombreTitular.trim()) {
        setNombreTitular(`${attendees[0].firstName.trim()} ${attendees[0].lastName.trim()}`)
      }
      setStep('payment')
    } catch {
      setError('Error de conexión al validar los datos. Intenta de nuevo.')
    } finally {
      setValidating(false)
    }
  }

  const copyPhone = async () => {
    try {
      await navigator.clipboard.writeText(PAYMENT_PHONE_RAW)
      setCopiedPhone(true)
      setTimeout(() => setCopiedPhone(false), 2000)
    } catch {
      // Fallback silencioso
    }
  }

  const handleVerifyPayment = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const titular = nombreTitular.trim()
    if (titular.length < 3) {
      setError('Ingresa el nombre y apellido del titular que realizó el Yape.')
      return
    }
    const cleanCode = codigoSeguridad.replace(/\D/g, '')
    if (cleanCode && cleanCode.length !== 3) {
      setError('El código de seguridad debe tener 3 dígitos (o déjalo vacío si pagaste desde Plin).')
      return
    }

    setError('')
    setNotFoundNotice(false)
    setVerifying(true)
    cancelVerifyRef.current = false

    let currentMaxAttempts = total > 500 ? 30 : 10
    setMaxAttemptsState(currentMaxAttempts)
    const apiAsistentes = toApiAsistentes(attendees)

    for (let i = 1; i <= currentMaxAttempts; i++) {
      if (cancelVerifyRef.current) break
      setAttempt(i)
      try {
        const res = await fetch('/api/entradas/verificar-pago', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tipo: selected.id,
            cantidad: isIndividual ? quantity : 1,
            metodoPago: 'yape',
            nombreTitular: titular,
            codigoSeguridad: cleanCode || null,
            codigoPromotor: (promotorValidado?.codigo || codigoPromotor.trim()) || undefined,
            botellas: isDiamond ? [botella1, botella2] : undefined,
            asistentes: apiAsistentes,
          }),
        })
        const data = (await res.json()) as {
          ok?: boolean
          pending?: boolean
          partial?: boolean
          montoDetectado?: number
          faltante?: number
          pagosDetectados?: number
          codigoQr?: string
          error?: string
        }
        if (res.ok && data.ok && data.codigoQr) {
          setMontoDetectado(total)
          setCodigoQr(data.codigoQr)
          setStep('confirmed')
          setVerifying(false)
          onConfirmed()
          return
        }
        if (typeof data.montoDetectado === 'number') {
          setMontoDetectado(data.montoDetectado)
          setPagosDetectados(data.pagosDetectados ?? 0)
          if (data.montoDetectado > 0 && currentMaxAttempts < 40) {
            currentMaxAttempts = 40
            setMaxAttemptsState(40)
          }
        }
        if (!data.pending) {
          setError(data.error || 'No se pudo completar la verificación.')
          setVerifying(false)
          return
        }
      } catch {
        setError('Error de red al verificar el pago. Intenta nuevamente.')
        setVerifying(false)
        return
      }

      if (i < currentMaxAttempts && !cancelVerifyRef.current) {
        await new Promise(resolve => setTimeout(resolve, 3000))
      }
    }

    if (!cancelVerifyRef.current) {
      setNotFoundNotice(true)
    }
    setVerifying(false)
  }

  const downloadQr = () => {
    const canvas = qrWrapperRef.current?.querySelector('canvas')
    if (!canvas) return
    const url = canvas.toDataURL('image/png')
    const link = document.createElement('a')
    link.href = url
    link.download = `qr-${codigoQr || 'after-hours'}.png`
    link.click()
  }

  const handleDownloadPdf = async () => {
    const canvas = qrWrapperRef.current?.querySelector('canvas')
    if (!canvas || !codigoQr) return
    setDownloadingPdf(true)
    try {
      const qrDataUrl = canvas.toDataURL('image/png')
      await downloadTicketPdf({
        codigoQr,
        qrDataUrl,
        tipo: selected.id,
        tipoNombre: selected.name,
        cantidadEntradas: isIndividual ? quantity : 1,
        totalPersonas: attendees.length,
        precioTotal: total,
        nombreTitular: nombreTitular.trim() || `${attendees[0].firstName.trim()} ${attendees[0].lastName.trim()}`,
        asistentes: toApiAsistentes(attendees),
      })
    } finally {
      setDownloadingPdf(false)
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget && !verifying) onClose() }}>
      <section className="purchase-modal" role="dialog" aria-modal="true" aria-labelledby="purchase-title">
        <button className="modal-close" onClick={() => { if (!verifying) onClose() }} aria-label="Cerrar ventana" disabled={verifying}><X /></button>

        {step === 'confirmed' ? (
          <div className="confirmation">
            <div className="success-icon"><Check /></div>
            <Eyebrow>Pago verificado · Tu noche empieza aquí</Eyebrow>
            <h2 id="purchase-title">¡Entrada confirmada!</h2>
            <p className="confirmation-copy">Guarda o descarga este código QR. Deberás presentarlo en la puerta el día del evento.</p>
            <div className="qr-card">
              <div ref={qrWrapperRef} className="qr-canvas-box">
                <QRCodeCanvas value={codigoQr} size={184} level="M" marginSize={2} />
              </div>
              <div>
                <span>CÓDIGO ÚNICO</span>
                <strong>{summary}</strong>
                <p>S/. {total} · Yape verificado</p>
                <code className="qr-code-text">{codigoQr}</code>
              </div>
            </div>
            <div className="confirmation-actions">
              <button type="button" className="button button-primary" onClick={handleDownloadPdf} disabled={downloadingPdf}>
                {downloadingPdf ? <><Loader2 size={16} className="spin-icon" /> Generando PDF...</> : <><FileDown size={16} /> Descargar entrada (PDF)</>}
              </button>
              <button type="button" className="button button-outline" onClick={downloadQr}>
                <Download size={16} /> Solo QR (PNG)
              </button>
              <button type="button" className="button button-outline" onClick={onClose}>Cerrar</button>
            </div>
            <p className="demo-note">Código válido para un solo ingreso · After Hours</p>
          </div>
        ) : step === 'payment' ? (
          <>
            <Eyebrow>Paso 2 de 2 · Pago seguro</Eyebrow>
            <h2 id="purchase-title">Paga con Yape</h2>
            <p className="modal-intro">
              {total > 500 ? (
                <>
                  Yape permite hasta S/. 500 por operación: realiza <strong>2 yapeos desde la misma cuenta</strong> (ej.{' '}
                  <strong>S/. 500 + S/. {total - 500}</strong>) para completar <strong>S/. {total}</strong>.
                </>
              ) : (
                <>Realiza el pago exacto de <strong>S/. {total}</strong> y luego presiona verificar.</>
              )}
            </p>
            <form onSubmit={handleVerifyPayment} noValidate>
              <div className="payment-scroll">
                <div className="method-tabs" role="tablist" aria-label="Método de pago">
                  <button type="button" role="tab" aria-selected="true" className="method-tab is-active">
                    <Smartphone size={15} /> Yape
                  </button>
                  <button type="button" role="tab" aria-selected="false" className="method-tab is-disabled" disabled>
                    <Smartphone size={15} /> Plin <span>Pronto</span>
                  </button>
                </div>

                <div className="yape-box">
                  <div className="yape-qr-wrap">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/yape.png" alt="Código QR de Yape" />
                  </div>
                  <div className="yape-details">
                    <span className="yape-label">Número Yape / Plin</span>
                    <div className="yape-phone-row">
                      <strong>{PAYMENT_PHONE}</strong>
                      <button type="button" className="copy-btn" onClick={copyPhone}>
                        {copiedPhone ? <><Check size={13} /> Copiado</> : <><Copy size={13} /> Copiar</>}
                      </button>
                    </div>
                    <div className="yape-amount">
                      <span>{total > 500 ? 'Total a completar' : 'Monto exacto'}</span>
                      <strong>S/. {total}</strong>
                    </div>
                    {total > 500 && (
                      <div className="yape-split-note">
                        Puedes enviar <strong>S/. 500 + S/. {total - 500}</strong> (o 2 partes que sumen S/. {total}).
                      </div>
                    )}
                    {promotorValidado && (
                      <div className="promo-applied">
                        Promotor: <strong>{promotorValidado.nombre}</strong> ({promotorValidado.codigo})
                      </div>
                    )}
                    <p className="yape-tip">Puedes yapear escaneando el QR o desde Plin al número indicado.</p>
                  </div>
                </div>

                {(total > 500 || montoDetectado > 0) && (
                  <div className={`live-payment-progress ${montoDetectado > 0 ? 'has-partial' : ''}`} aria-live="polite">
                    <div className="live-progress-top">
                      <div>
                        <span>Verificado en vivo</span>
                        <strong>S/. {montoDetectado} <small>de S/. {total}</small></strong>
                      </div>
                      <div className="live-progress-missing">
                        <span>Falta</span>
                        <strong>S/. {Math.max(0, total - montoDetectado)}</strong>
                      </div>
                    </div>
                    <div className="progress-bar">
                      <span style={{ width: `${Math.min(100, (montoDetectado / total) * 100)}%` }} />
                    </div>
                    <small className="live-progress-foot">
                      {montoDetectado > 0
                        ? `${pagosDetectados} ${pagosDetectados === 1 ? 'pago detectado' : 'pagos detectados'} · Esperando S/. ${Math.max(0, total - montoDetectado)} restantes de la misma cuenta`
                        : 'Envía el primer Yape y presiona Verificar para ver tu avance en vivo'}
                    </small>
                  </div>
                )}

                <div className="form-grid payment-fields">
                  <label className="form-field form-field-wide">
                    <span>Nombre del titular que realiza el pago</span>
                    <input
                      type="text"
                      value={nombreTitular}
                      placeholder="Ej. Gustavo Ccallo"
                      maxLength={100}
                      disabled={verifying}
                      onChange={e => setNombreTitular(e.target.value)}
                    />
                    <small className="field-subtle">Tal como aparece en tu cuenta de Yape o Plin.</small>
                  </label>
                  <label className="form-field form-field-wide">
                    <span>Código de seguridad de Yape (opcional)</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={codigoSeguridad}
                      placeholder="3 dígitos (ej. 226)"
                      maxLength={3}
                      disabled={verifying}
                      onChange={e => setCodigoSeguridad(e.target.value.replace(/\D/g, '').slice(0, 3))}
                    />
                    <small className="field-subtle">Si pagas desde Plin hacia Yape, déjalo vacío.</small>
                  </label>
                </div>

                {verifying && (
                  <div className="verifying-box" role="status" aria-live="polite">
                    <Loader2 size={18} className="spin-icon" />
                    <div>
                      <strong>
                        {montoDetectado > 0
                          ? `S/. ${montoDetectado} verificado · Esperando S/. ${Math.max(0, total - montoDetectado)} restantes...`
                          : 'Buscando tu pago en Yape...'}
                      </strong>
                      <span>Intento {attempt} de {maxAttemptsState} · Actualización automática cada 3s</span>
                    </div>
                    <button
                      type="button"
                      className="cancel-verify-btn"
                      onClick={() => { cancelVerifyRef.current = true; setVerifying(false) }}
                    >
                      Pausar
                    </button>
                  </div>
                )}

                {notFoundNotice && !verifying && (
                  <div className="verify-not-found" role="alert">
                    <AlertCircle size={18} />
                    <div>
                      {montoDetectado > 0 ? (
                        <>
                          <strong>Ya corroboramos S/. {montoDetectado} de S/. {total}</strong>
                          <p>
                            Falta completar <strong>S/. {Math.max(0, total - montoDetectado)}</strong> desde la misma cuenta al{' '}
                            <strong>{PAYMENT_PHONE}</strong>. En cuanto envíes el monto restante, presiona <strong>Completar verificación</strong>.
                          </p>
                        </>
                      ) : (
                        <>
                          <strong>No se pudo corroborar tu pago todavía</strong>
                          <p>
                            Espera unos momentos y vuelve a intentarlo — a veces la notificación de Yape tarda unos segundos en llegar.
                            Asegúrate también de enviar al <strong>{PAYMENT_PHONE}</strong> y que el nombre del titular coincida.
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {error && <p className="form-error" role="alert">{error}</p>}

              <div className="modal-footer">
                <button
                  type="button"
                  className="button button-outline"
                  disabled={verifying}
                  onClick={() => { setError(''); setNotFoundNotice(false); setStep('attendees') }}
                >
                  <ArrowLeft size={16} /> Volver
                </button>
                <button className="button button-primary" type="submit" disabled={verifying}>
                  {verifying ? (
                    <><Loader2 size={16} className="spin-icon" /> Verificando...</>
                  ) : montoDetectado > 0 ? (
                    <><RefreshCw size={15} /> Completar verificación</>
                  ) : notFoundNotice ? (
                    <><RefreshCw size={15} /> Volver a corroborar</>
                  ) : (
                    <>Ya pagué · Verificar <ArrowRight size={17} /></>
                  )}
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <Eyebrow>Paso 1 de 2 · Reserva tu lugar</Eyebrow>
            <h2 id="purchase-title">{selected.name}</h2>
            <p className="modal-intro">
              {isIndividual ? 'Elige cuántas entradas quieres y completa los datos únicos de cada asistente.' : `Completa los datos únicos de los ${selected.people} asistentes.`}
            </p>
            <form onSubmit={handleAttendeesSubmit} noValidate>
              {isIndividual && (
                <div className="qty-picker">
                  <div>
                    <strong>Cantidad de entradas</strong>
                    <small>S/. {selected.price} c/u · máximo {effectiveMax}</small>
                  </div>
                  <div className="qty-control">
                    <button type="button" onClick={() => changeQuantity(quantity - 1)} disabled={quantity <= 1} aria-label="Quitar una entrada"><Minus size={16} /></button>
                    <output aria-live="polite">{quantity}</output>
                    <button type="button" onClick={() => changeQuantity(quantity + 1)} disabled={quantity >= effectiveMax} aria-label="Agregar una entrada"><Plus size={16} /></button>
                  </div>
                </div>
              )}

              {multi && (
                <div className="attendee-progress">
                  <div className="progress-bar"><span style={{ width: `${(completeCount / attendees.length) * 100}%` }} /></div>
                  <span className="progress-label">{completeCount}/{attendees.length} asistentes listos</span>
                </div>
              )}

              <div className="attendee-list">
                {multi ? attendees.map((person, index) => {
                  const open = openIndex === index
                  const complete = isComplete(person)
                  const showErrors = revealed.includes(index)
                  const fullName = `${person.firstName} ${person.lastName}`.trim()
                  return (
                    <div key={index} className={`attendee ${complete ? 'is-complete' : ''} ${open ? 'is-open' : ''} ${showErrors && !complete ? 'has-errors' : ''}`}>
                      <button type="button" className="attendee-toggle" aria-expanded={open} aria-controls={`attendee-${index}`} onClick={() => setOpenIndex(current => (current === index ? null : index))}>
                        <span className="attendee-num">{complete ? <Check size={16} /> : pad(index + 1)}</span>
                        <span className="attendee-summary">
                          <strong>{fullName || `Asistente ${pad(index + 1)}`}</strong>
                          <small>{complete ? `DNI ${person.dni} · Datos completos` : showErrors ? 'Faltan datos' : index === 0 ? 'Titular de la compra' : 'Toca para completar'}</small>
                        </span>
                        <ChevronDown className="attendee-chevron" size={18} />
                      </button>
                      <div className="attendee-body" id={`attendee-${index}`} inert={!open}>
                        <div className="attendee-inner">
                          <div className="attendee-content">
                            <AttendeeFields attendee={person} showErrors={showErrors} onChange={(key, value) => updateAttendee(index, key, value)} />
                            {index < attendees.length - 1 && (
                              <button type="button" className="attendee-next" onClick={() => goNext(index)}>
                                Siguiente asistente <ArrowRight size={15} />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                }) : (
                  <div className="attendee-single">
                    <AttendeeFields attendee={attendees[0]} showErrors={revealed.includes(0)} onChange={(key, value) => updateAttendee(0, key, value)} />
                  </div>
                )}

                {isDiamond && (
                  <div className="bottle-picker">
                    <span className="bottle-picker-title">Elige tus 2 botellas incluidas</span>
                    <div className="form-grid">
                      <label className="form-field">
                        <span>1ra botella</span>
                        <select value={botella1} onChange={e => setBotella1(e.target.value)}>
                          {DIAMOND_BOTTLE_1_OPTIONS.map(opt => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </label>
                      <label className="form-field">
                        <span>2da botella</span>
                        <select value={botella2} onChange={e => setBotella2(e.target.value)}>
                          {DIAMOND_BOTTLE_2_OPTIONS.map(opt => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                )}

                <label className="promo-field">
                  <span>Código de promotor <small>(opcional)</small></span>
                  <input
                    type="text"
                    value={codigoPromotor}
                    placeholder="Ej. CARLOS48"
                    maxLength={20}
                    autoComplete="off"
                    onChange={e => setCodigoPromotor(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                  />
                </label>
              </div>

              {error && <p className="form-error" role="alert">{error}</p>}
              <div className="modal-footer">
                <div>
                  <span>Total{isIndividual && quantity > 1 ? ` · ${quantity} × S/. ${selected.price}` : ''}</span>
                  <strong>S/. {total}</strong>
                </div>
                <button className="button button-primary" type="submit" disabled={validating}>
                  {validating ? <><Loader2 size={16} className="spin-icon" /> Validando...</> : <>Siguiente <ArrowRight size={17} /></>}
                </button>
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  )
}

function TickerTrack() {
  return (
    <div className="ticker-track">
      {[...tickerItems, ...tickerItems].map((item, index) => <span key={index}>{item}</span>)}
    </div>
  )
}

function TicketSwipeDeck({
  items,
  renderCard,
}: {
  items: Package[]
  renderCard: (item: Package, displayIndex: number) => React.ReactNode
}) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [dragX, setDragX] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [flyingNext, setFlyingNext] = useState(false)
  const [returningFromButton, setReturningFromButton] = useState(false)
  const [incomingSnap, setIncomingSnap] = useState<'land' | 'retreat' | null>(null)

  const pointerRef = useRef<{
    id: number | null
    startX: number
    startY: number
    startTime: number
    lock: 'none' | 'horizontal' | 'vertical'
    captured: boolean
  }>({ id: null, startX: 0, startY: 0, startTime: 0, lock: 'none', captured: false })
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  const total = items.length
  const busy = flyingNext || returningFromButton || incomingSnap !== null

  const goNext = useCallback(() => {
    if (busy) return
    setFlyingNext(true)
    setDragging(false)
    setDragX(0)
    timerRef.current = window.setTimeout(() => {
      setActiveIndex(current => (current + 1) % total)
      setFlyingNext(false)
    }, 240)
  }, [busy, total])

  const goPrevFromButton = useCallback(() => {
    if (busy) return
    setDragging(false)
    setDragX(0)
    setActiveIndex(current => (current - 1 + total) % total)
    setReturningFromButton(true)
    timerRef.current = window.setTimeout(() => {
      setReturningFromButton(false)
    }, 340)
  }, [busy, total])

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (busy) return
    if ((e.target as HTMLElement).closest('button')) return
    pointerRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: Date.now(),
      lock: 'none',
      captured: false,
    }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = pointerRef.current
    if (state.id !== e.pointerId || busy) return

    const dx = e.clientX - state.startX
    const dy = e.clientY - state.startY

    if (state.lock === 'none') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      if (Math.abs(dx) > Math.abs(dy)) {
        state.lock = 'horizontal'
        if (!state.captured) {
          try {
            e.currentTarget.setPointerCapture(e.pointerId)
            state.captured = true
          } catch {
            // ignore
          }
        }
        setDragging(true)
      } else {
        state.lock = 'vertical'
        return
      }
    }

    if (state.lock === 'horizontal') {
      setDragX(dx)
    }
  }

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = pointerRef.current
    if (state.id !== e.pointerId) return
    if (state.captured) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId)
      } catch {
        // ignore
      }
    }
    const dx = e.clientX - state.startX
    const elapsed = Math.max(1, Date.now() - state.startTime)
    const velocity = Math.abs(dx) / elapsed
    const wasHorizontal = state.lock === 'horizontal'

    pointerRef.current = { id: null, startX: 0, startY: 0, startTime: 0, lock: 'none', captured: false }

    if (!wasHorizontal) {
      setDragging(false)
      setDragX(0)
      return
    }

    const passedThreshold = Math.abs(dx) > 68 || (Math.abs(dx) > 32 && velocity > 0.45)

    if (dx < 0) {
      if (passedThreshold) {
        goNext()
      } else {
        setDragging(false)
        setDragX(0)
      }
    } else if (dx > 0) {
      setDragging(false)
      if (passedThreshold) {
        setIncomingSnap('land')
        timerRef.current = window.setTimeout(() => {
          setActiveIndex(current => (current - 1 + total) % total)
          setIncomingSnap(null)
          setDragX(0)
        }, 260)
      } else {
        setIncomingSnap('retreat')
        timerRef.current = window.setTimeout(() => {
          setIncomingSnap(null)
          setDragX(0)
        }, 230)
      }
    } else {
      setDragging(false)
      setDragX(0)
    }
  }

  const visibleOffsets = [2, 1, 0]
  const prevIndex = (activeIndex - 1 + total) % total
  const prevItem = items[prevIndex]
  const showIncomingPrev = (dragging && dragX > 0) || incomingSnap !== null
  const rightProgress = Math.min(1, Math.max(0, dragX / 240))

  let incomingStyle: React.CSSProperties | undefined
  if (incomingSnap === 'land') {
    incomingStyle = { transform: 'translate3d(0, 0, 0) rotate(0deg)', opacity: 1 }
  } else if (incomingSnap === 'retreat') {
    incomingStyle = { transform: 'translate3d(-115%, 16px, 0) rotate(-15deg)', opacity: 0 }
  } else if (dragging && dragX > 0) {
    incomingStyle = {
      transform: `translate3d(calc(-102% + ${dragX}px), ${16 * (1 - rightProgress)}px, 0) rotate(${-14 * (1 - rightProgress)}deg)`,
      opacity: Math.min(1, 0.35 + rightProgress * 0.75),
      transition: 'none',
    }
  }

  return (
    <div className="swipe-deck">
      <div className="swipe-pills" role="tablist" aria-label="Elegir tipo de entrada">
        {items.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={idx === activeIndex}
            className={`swipe-pill ${idx === activeIndex ? 'is-active' : ''}`}
            onClick={() => {
              if (!busy) {
                setActiveIndex(idx)
                setDragX(0)
              }
            }}
          >
            {item.name === 'Entrada General' ? 'General' : item.name}
          </button>
        ))}
      </div>

      <div className="swipe-stage">
        {visibleOffsets.map(offset => {
          const itemIndex = (activeIndex + offset) % total
          const item = items[itemIndex]
          const isTop = offset === 0

          let style: React.CSSProperties | undefined
          if (isTop) {
            if (flyingNext) {
              style = { transform: 'translate3d(-125%, 14px, 0) rotate(-16deg)', opacity: 0 }
            } else if (dragging && dragX < 0) {
              const rot = Math.max(-14, dragX * 0.045)
              style = {
                transform: `translate3d(${dragX}px, ${Math.abs(dragX) * 0.04}px, 0) rotate(${rot}deg)`,
                transition: 'none',
              }
            } else if (dragging && dragX > 0) {
              style = {
                transform: `translate3d(0, ${14 * rightProgress}px, 0) scale(${1 - 0.05 * rightProgress})`,
                opacity: 1 - 0.28 * rightProgress,
                transition: 'none',
              }
            } else if (incomingSnap === 'land') {
              style = {
                transform: 'translate3d(0, 14px, 0) scale(.95)',
                opacity: 0.72,
              }
            }
          }

          return (
            <div
              key={`${item.id}-${offset}`}
              className={`swipe-card swipe-depth-${offset} ${isTop && dragging && dragX < 0 ? 'is-dragging' : ''} ${isTop && returningFromButton ? 'is-returning' : ''}`}
              style={style}
              aria-hidden={!isTop}
              onPointerDown={isTop ? onPointerDown : undefined}
              onPointerMove={isTop ? onPointerMove : undefined}
              onPointerUp={isTop ? finishDrag : undefined}
              onPointerCancel={isTop ? finishDrag : undefined}
            >
              {renderCard(item, itemIndex + 1)}
            </div>
          )
        })}

        {showIncomingPrev && (
          <div
            className={`swipe-card swipe-incoming ${dragging ? 'is-dragging' : ''}`}
            style={incomingStyle}
            aria-hidden="true"
          >
            {renderCard(prevItem, prevIndex + 1)}
          </div>
        )}
      </div>

      <div className="swipe-controls">
        <button
          type="button"
          className="swipe-nav-btn"
          onClick={goPrevFromButton}
          aria-label="Entrada anterior"
        >
          <ChevronLeft size={18} />
        </button>

        <div className="swipe-status">
          <div className="swipe-dots" aria-hidden="true">
            {items.map((item, idx) => (
              <span key={item.id} className={idx === activeIndex ? 'is-active' : ''} />
            ))}
          </div>
          <small>Desliza la tarjeta · {activeIndex + 1} de {total}</small>
        </div>

        <button
          type="button"
          className="swipe-nav-btn"
          onClick={goNext}
          aria-label="Siguiente entrada"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  )
}

export default function EventLanding() {
  const [selected, setSelected] = useState<Package | null>(null)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [availability, setAvailability] = useState<TicketAvailability | null>(null)
  const closePurchase = useCallback(() => setSelected(null), [])
  const closeNav = () => setMobileNavOpen(false)

  const refreshAvailability = useCallback(() => {
    fetch('/api/entradas/disponibilidad', { cache: 'no-store' })
      .then(res => res.json())
      .then((data: { ok?: boolean; disponibilidad?: TicketAvailability }) => {
        if (data.ok && data.disponibilidad) {
          setAvailability(data.disponibilidad)
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    refreshAvailability()
  }, [refreshAvailability])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const renderTicketCard = (item: Package, displayIndex: number) => {
    const Icon = packageIcons[item.id]
    const isIndividual = isIndividualPackage(item.id)

    // Stock para Early Bird, Box Platinum y Box Diamond
    const stock =
      item.id === 'early_bird' || item.id === 'platinum' || item.id === 'diamond'
        ? availability?.[item.id] ?? null
        : null

    // Ventana de fechas para Preventa 1 y Preventa 2
    const presaleStatus =
      item.id === 'preventa_1' || item.id === 'preventa_2'
        ? availability?.ventanas?.[item.id] ?? getPresaleStatus(item.id)
        : null

    const isSoldOut = stock !== null && stock.disponibles <= 0
    const isUpcoming = presaleStatus === 'upcoming'
    const isExpired = presaleStatus === 'expired'
    const isDisabled = isSoldOut || isUpcoming || isExpired

    const isLowStock =
      stock !== null &&
      !isSoldOut &&
      (item.id === 'early_bird' ? stock.disponibles <= 5 : stock.disponibles === 1)

    let badgeText: string | null = null
    let badgeTone = ''
    if (stock) {
      if (isSoldOut) {
        badgeText = 'Agotado'
        badgeTone = 'is-empty'
      } else if (isLowStock) {
        badgeText = item.id === 'early_bird' ? `Quedan ${stock.disponibles}/${stock.total}` : `¡Último! (1/${stock.total})`
        badgeTone = 'is-low'
      } else {
        badgeText = `${stock.disponibles}/${stock.total} disp.`
      }
    } else if (presaleStatus && (item.id === 'preventa_1' || item.id === 'preventa_2')) {
      const win = PRESALE_WINDOWS[item.id]
      if (isUpcoming) {
        badgeText = `Desde ${win.startLabel}`
        badgeTone = 'is-upcoming'
      } else if (isExpired) {
        badgeText = 'Ya pasó'
        badgeTone = 'is-empty'
      } else {
        badgeText = 'Habilitada'
      }
    }

    let buttonLabel: React.ReactNode
    if (isSoldOut) {
      buttonLabel = isIndividual ? 'Agotado' : 'Box agotado'
    } else if (isUpcoming) {
      buttonLabel = 'Todavía no habilitada'
    } else if (isExpired) {
      buttonLabel = 'Ya finalizó'
    } else if (isIndividual) {
      buttonLabel = <>Comprar {item.name === 'Entrada General' ? 'entradas' : item.name} <ArrowRight size={16} /></>
    } else {
      buttonLabel = <>Reservar {item.name} <ArrowRight size={16} /></>
    }

    const cardStateClass = isSoldOut || isExpired ? 'is-sold-out' : isUpcoming ? 'is-upcoming-card' : ''
    const buttonVariant = isSoldOut || isExpired
      ? 'button-soldout'
      : isUpcoming
        ? 'button-upcoming'
        : 'button-outline'

    return (
      <article className={`ticket tier-${item.id} ${cardStateClass}`} key={item.id}>
        {isSoldOut && <span className="ticket-stamp ticket-stamp-soldout">Agotado</span>}
        {isExpired && <span className="ticket-stamp ticket-stamp-soldout">Finalizada</span>}
        {isUpcoming && <span className="ticket-stamp ticket-stamp-upcoming">Próximamente</span>}
        <div className="ticket-main">
          <div className="ticket-head">
            <span>N° {pad(displayIndex)} · {item.kind}</span>
            {badgeText ? (
              <span className={`stock-badge ${badgeTone}`}>{badgeText}</span>
            ) : (
              <Icon />
            )}
          </div>
          <h3 className="ticket-name">{item.title[0]}<em>{item.title[1]}</em></h3>
          <p className="ticket-tagline">{item.description}</p>
          <ul className="ticket-perks">
            {item.perks.map(perk => <li key={perk}><Check />{perk}</li>)}
          </ul>
        </div>
        <div className="ticket-tear" aria-hidden="true" />
        <div className="ticket-stub">
          <div className="ticket-price"><small>S/.</small>{item.price}</div>
          <div className="ticket-admit">
            {isIndividual ? 'Por persona' : 'Admite'}
            <strong>{isIndividual ? `x${item.id === 'early_bird' && stock ? Math.min(INDIVIDUAL_MAX, stock.disponibles) : INDIVIDUAL_MAX} máx.` : `${item.people} pers.`}</strong>
          </div>
          <div className="barcode" aria-hidden="true" />
          <button
            className={`button ${buttonVariant}`}
            disabled={isDisabled}
            onClick={() => { if (!isDisabled) setSelected(item) }}
          >
            {buttonLabel}
          </button>
        </div>
      </article>
    )
  }

  const modalMaxQty =
    selected?.id === 'early_bird'
      ? Math.min(INDIVIDUAL_MAX, availability?.early_bird.disponibles ?? INDIVIDUAL_MAX)
      : INDIVIDUAL_MAX

  return (
    <main>
      <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
        <a className="brand" href="#inicio" aria-label="After Hours, inicio">
          <span className="brand-mark">AH</span>
          <span>AFTER<span className="brand-muted">HOURS</span></span>
        </a>
        <button className="mobile-menu" aria-label="Abrir menú" aria-expanded={mobileNavOpen} onClick={() => setMobileNavOpen(value => !value)}>
          {mobileNavOpen ? <X /> : <Menu />}
        </button>
        <nav className={mobileNavOpen ? 'nav-links nav-open' : 'nav-links'} aria-label="Navegación principal">
          <a href="#entradas" onClick={closeNav}>Entradas</a>
          <a href="#bar" onClick={closeNav}>Bar</a>
          <a href="#estelar" onClick={closeNav}>Medianoche</a>
          <a className="nav-cta" href="#entradas" onClick={closeNav}>Conseguir entradas <ArrowRight size={14} /></a>
        </nav>
      </header>

      <section className="hero" id="inicio">
        <div className="hero-image" />
        <div className="hero-overlay" />
        <div className="snow-layer snow-far" aria-hidden="true" />
        <div className="snow-layer snow-near" aria-hidden="true" />
        <div className="hero-content">
          <p className="hero-kicker"><span className="kicker-star" aria-hidden="true" />Edición Navidad · After Hours</p>
          <h1 className="hero-title">
            <span className="t-outline">Chocolatada</span>
            <span className="t-party">
              <span className="t-neon">Alcohólica</span>
              <span className="t-bang">!</span>
              <span className="hero-sticker" aria-hidden="true"><small>Sáb</small>12 Dic</span>
            </span>
          </h1>
          <p className="hero-subtitle">
            Regalos fuera, copas arriba. <strong>DJ en vivo, bar premium y una noche de travesuras navideñas</strong> que nadie va a querer que termine.
          </p>
          <div className="event-meta">
            <div><CalendarDays /><span><small>FECHA</small>Sábado 12 de diciembre</span></div>
            <div><Clock3 /><span><small>HORA</small>9:00 PM</span></div>
            <div><MapPin /><span><small>LUGAR</small>Hacienda Nápoles, Socabaya</span></div>
          </div>
          <div className="hero-actions">
            <a href="#entradas" className="button button-primary button-lg">Quiero mi entrada <ArrowRight size={18} /></a>
            <a href="#bar" className="button button-ghost button-lg">Ver la barra</a>
          </div>
        </div>
        <div className="hero-side-label">NAVIDAD · AREQUIPA · 2026</div>
      </section>

      <div className="ticker-wrap" aria-hidden="true">
        <div className="ticker ticker-back"><TickerTrack /></div>
        <div className="ticker ticker-front"><TickerTrack /></div>
      </div>

      <section className="tickets-section" id="entradas">
        <div className="section-heading">
          <div>
            <Eyebrow>Edición Navidad · Aforo exclusivo</Eyebrow>
            <h2>ASEGURA TU <span>LUGAR.</span></h2>
          </div>
          <p>Elige tu etapa de entrada o reserva tu box<br className="desktop-break" /> para la noche navideña más esperada.</p>
        </div>

        <div className="tickets-desktop">
          <div className="ticket-group">
            <div className="ticket-group-head">
              <span>Entradas individuales</span>
              <small>Early Bird limitado · Preventas por fecha · General siempre abierta</small>
            </div>
            <div className="ticket-grid ticket-grid-individual">
              {individualPackages.map((item, idx) => renderTicketCard(item, idx + 1))}
            </div>
          </div>

          <div className="ticket-group ticket-group-boxes">
            <div className="ticket-group-head">
              <span>Boxes exclusivos</span>
              <small>Cupo limitado · Incluyen entradas y botella</small>
            </div>
            <div className="ticket-grid ticket-grid-boxes">
              {boxPackages.map((item, idx) => renderTicketCard(item, individualPackages.length + idx + 1))}
            </div>
          </div>
        </div>

        <div className="tickets-mobile">
          <TicketSwipeDeck
            items={[...individualPackages, ...boxPackages]}
            renderCard={renderTicketCard}
          />
        </div>

        <p className="tickets-fineprint">Pago verificado al instante vía Yape · Código QR único por compra.</p>
      </section>

      <section className="bar-section" id="bar">
        <div className="section-heading">
          <div>
            <Eyebrow>Bar &amp; drinks · Menú</Eyebrow>
            <h2>PIDE TU<br /><span>BOTELLA.</span></h2>
          </div>
          <div className="neon-sign">
            <strong>¡Corcho libre de latas!</strong>
            <span>9:00 PM — 10:00 PM</span>
          </div>
        </div>
        <div className="drink-grid">
          {drinks.map((drink, index) => (
            <article className="drink-card" key={drink.name}>
              <div className="drink-media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={drink.image} alt={`Botella de ${drink.name}`} loading="lazy" />
                <span className="drink-index">{pad(index + 1)}</span>
                <span className="price-sticker"><small>S/.</small>{drink.price}</span>
              </div>
              <div className="drink-info">
                <h3>{drink.name}</h3>
                <div className="drink-meta">
                  <span>{drink.bottle}</span>
                  <span className="drink-mixer">+ {drink.mixer}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
        <p className="bar-note">Barra abierta toda la noche · Precios en soles</p>
      </section>

      <section className="main-event" id="estelar">
        <div className="ring-lines" />
        <div className="main-event-inner">
          <Eyebrow>El momento que estabas esperando</Eyebrow>
          <span className="midnight">00:00 <span>AM</span></span>
          <h2>EL BRINDIS<br /><span>ESTELAR.</span></h2>
          <p>Cuando el reloj marque la medianoche, Chocolatada Alcohólica sube de nivel. Luces encendidas, música sin freno, brindis navideño y sorpresas en pista para celebrar como se debe hasta el amanecer.</p>
          <a href="#entradas" className="text-link">Asegura tu lugar <ArrowRight size={17} /></a>
        </div>
        <div className="event-glow" />
      </section>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="brand footer-brand">
            <span className="brand-mark">AH</span>
            <span>AFTER<span className="brand-muted">HOURS</span></span>
          </div>
          <div className="footer-event">
            <strong>CHOCOLATADA ALCOHÓLICA</strong>
            <span>Edición Navidad · Organizado por After Hours</span>
          </div>
          <a className="button button-primary" href="#entradas">¡Compra tus entradas ahora! <ArrowRight size={16} /></a>
        </div>
        <div className="footer-bottom">
          <span>© 2026 AFTER HOURS · TODOS LOS DERECHOS RESERVADOS</span>
          <a href="#inicio">VOLVER ARRIBA ↑</a>
          <span>HECHO PARA UNA NOCHE INOLVIDABLE</span>
        </div>
      </footer>

      {selected && (
        <PurchaseModal
          key={selected.id}
          selected={selected}
          maxQuantity={modalMaxQty}
          onClose={closePurchase}
          onConfirmed={refreshAvailability}
        />
      )}
    </main>
  )
}
