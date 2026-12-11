'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { QRCodeCanvas } from 'qrcode.react'
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  Download,
  FileDown,
  Loader2,
  MapPin,
  Menu,
  Ticket,
  Users,
  X,
} from 'lucide-react'
import { downloadTicketPdf } from '@/lib/ticket-pdf'

type GuestForm = {
  nombres: string
  apellidos: string
  telefono: string
  dni: string
}

const tickerItems = [
  'Cumpleaños de Gustavo',
  'Sábado 12 · Diciembre',
  '8:00 PM',
  'Juegos en la fiesta',
  'DJ en vivo',
  'Entrada gratis',
  'Hacienda Nápoles',
]

const validators: Record<keyof GuestForm, (v: string) => boolean> = {
  nombres: v => v.trim().length >= 2,
  apellidos: v => v.trim().length >= 2,
  telefono: v => v.replace(/\D/g, '').length >= 9,
  dni: v => /^\d{8}$/.test(v),
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="eyebrow">
      <span />
      {children}
    </p>
  )
}

function TickerTrack() {
  return (
    <div className="ticker-track">
      {[...tickerItems, ...tickerItems].map((item, index) => (
        <span key={index}>{item}</span>
      ))}
    </div>
  )
}

function RegisterModal({
  showLista,
  onClose,
  onRegistered,
}: {
  showLista: boolean
  onClose: () => void
  onRegistered: () => void
}) {
  const [form, setForm] = useState<GuestForm>({
    nombres: '',
    apellidos: '',
    telefono: '',
    dni: '',
  })
  const [showErrors, setShowErrors] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [codigoQr, setCodigoQr] = useState('')
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const qrWrapperRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose, submitting])

  const updateField = (key: keyof GuestForm, value: string) => {
    const clean = key === 'dni' ? value.replace(/\D/g, '').slice(0, 8) : value
    setForm(current => ({ ...current, [key]: clean }))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const allValid = (Object.keys(validators) as (keyof GuestForm)[]).every(k =>
      validators[k](form[k])
    )
    if (!allValid) {
      setShowErrors(true)
      setError('Revisa los campos marcados antes de registrarte.')
      return
    }

    setError('')
    setSubmitting(true)
    try {
      const res = await fetch('/api/invitados', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombres: form.nombres.trim(),
          apellidos: form.apellidos.trim(),
          telefono: form.telefono.trim(),
          dni: form.dni.trim(),
        }),
      })
      const data = (await res.json()) as { ok?: boolean; codigoQr?: string; error?: string }
      if (!res.ok || !data.ok || !data.codigoQr) {
        setError(data.error || 'No se pudo completar el registro.')
        return
      }
      setCodigoQr(data.codigoQr)
      onRegistered()
    } catch {
      setError('Error de conexión. Intenta nuevamente.')
    } finally {
      setSubmitting(false)
    }
  }

  const downloadQr = () => {
    const canvas = qrWrapperRef.current?.querySelector('canvas')
    if (!canvas) return
    const url = canvas.toDataURL('image/png')
    const link = document.createElement('a')
    link.href = url
    link.download = `qr-cumple-gustavo-${codigoQr}.png`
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
        nombres: form.nombres.trim(),
        apellidos: form.apellidos.trim(),
        dni: form.dni.trim(),
        telefono: form.telefono.trim(),
      })
    } finally {
      setDownloadingPdf(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !submitting) onClose()
      }}
    >
      <section className="purchase-modal" role="dialog" aria-modal="true" aria-labelledby="register-title">
        <button
          className="modal-close"
          onClick={() => {
            if (!submitting) onClose()
          }}
          aria-label="Cerrar ventana"
          disabled={submitting}
        >
          <X />
        </button>

        {codigoQr ? (
          <div className="confirmation">
            <div className="success-icon">
              <Check />
            </div>
            <Eyebrow>Registro confirmado · Nos vemos el sábado 12</Eyebrow>
            <h2 id="register-title">¡Ya estás en la lista!</h2>
            <p className="confirmation-copy">
              Descarga tu pase en PDF o guarda tu código QR para presentarlo al ingresar a la fiesta.
            </p>
            <div className="qr-card">
              <div ref={qrWrapperRef} className="qr-canvas-box">
                <QRCodeCanvas value={codigoQr} size={184} level="M" marginSize={2} />
              </div>
              <div>
                <span>PASE PERSONAL</span>
                <strong>
                  {form.nombres.trim()} {form.apellidos.trim()}
                </strong>
                <p>Entrada gratis · 1 persona</p>
                <code className="qr-code-text">{codigoQr}</code>
              </div>
            </div>
            <div className="confirmation-actions">
              <button
                type="button"
                className="button button-primary"
                onClick={handleDownloadPdf}
                disabled={downloadingPdf}
              >
                {downloadingPdf ? (
                  <>
                    <Loader2 size={16} className="spin-icon" /> Generando PDF...
                  </>
                ) : (
                  <>
                    <FileDown size={16} /> Descargar pase (PDF)
                  </>
                )}
              </button>
              <button type="button" className="button button-outline" onClick={downloadQr}>
                <Download size={16} /> Solo QR (PNG)
              </button>
              {showLista && (
                <Link href="/lista" className="button button-outline">
                  <Users size={16} /> Ver lista
                </Link>
              )}
            </div>
            <p className="demo-note">Cumpleaños de Gustavo · Sábado 12 de diciembre · 8:00 PM</p>
          </div>
        ) : (
          <>
            <Eyebrow>Entrada libre · Pase personal</Eyebrow>
            <h2 id="register-title">Confirma tu asistencia</h2>
            <p className="modal-intro">
              Completa tus datos para quedar en la lista oficial y generar tu pase QR gratuito.
            </p>
            <form onSubmit={handleSubmit} noValidate>
              <div className="attendee-single">
                <div className="form-grid">
                  <label className="form-field">
                    <span>Nombres</span>
                    <input
                      type="text"
                      className={showErrors && !validators.nombres(form.nombres) ? 'is-invalid' : undefined}
                      value={form.nombres}
                      placeholder="Tus nombres"
                      maxLength={80}
                      autoComplete="given-name"
                      onChange={e => updateField('nombres', e.target.value)}
                    />
                    {showErrors && !validators.nombres(form.nombres) && (
                      <small className="field-hint">Ingresa tus nombres</small>
                    )}
                  </label>

                  <label className="form-field">
                    <span>Apellidos</span>
                    <input
                      type="text"
                      className={showErrors && !validators.apellidos(form.apellidos) ? 'is-invalid' : undefined}
                      value={form.apellidos}
                      placeholder="Tus apellidos"
                      maxLength={80}
                      autoComplete="family-name"
                      onChange={e => updateField('apellidos', e.target.value)}
                    />
                    {showErrors && !validators.apellidos(form.apellidos) && (
                      <small className="field-hint">Ingresa tus apellidos</small>
                    )}
                  </label>

                  <label className="form-field">
                    <span>Número de celular</span>
                    <input
                      type="tel"
                      inputMode="tel"
                      className={showErrors && !validators.telefono(form.telefono) ? 'is-invalid' : undefined}
                      value={form.telefono}
                      placeholder="999 999 999"
                      maxLength={15}
                      autoComplete="tel"
                      onChange={e => updateField('telefono', e.target.value)}
                    />
                    {showErrors && !validators.telefono(form.telefono) && (
                      <small className="field-hint">Mínimo 9 dígitos</small>
                    )}
                  </label>

                  <label className="form-field">
                    <span>DNI</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      className={showErrors && !validators.dni(form.dni) ? 'is-invalid' : undefined}
                      value={form.dni}
                      placeholder="8 dígitos"
                      maxLength={8}
                      autoComplete="off"
                      onChange={e => updateField('dni', e.target.value)}
                    />
                    {showErrors && !validators.dni(form.dni) && (
                      <small className="field-hint">El DNI debe tener 8 dígitos</small>
                    )}
                  </label>
                </div>
              </div>

              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}

              <div className="modal-footer">
                <div>
                  <span>Ingreso</span>
                  <strong>GRATIS</strong>
                </div>
                <button className="button button-primary" type="submit" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 size={16} className="spin-icon" /> Registrando...
                    </>
                  ) : (
                    <>
                      Registrarme <ArrowRight size={17} />
                    </>
                  )}
                </button>
              </div>
            </form>
          </>
        )}
      </section>
    </div>
  )
}

export default function EventLanding() {
  const [modalOpen, setModalOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [guestCount, setGuestCount] = useState<number | null>(null)
  const [showLista, setShowLista] = useState(false)

  const closeModal = useCallback(() => setModalOpen(false), [])
  const closeNav = () => setMobileNavOpen(false)

  const refreshGuestCount = useCallback(() => {
    fetch('/api/invitados', { cache: 'no-store' })
      .then(res => res.json())
      .then((data: { ok?: boolean; mostrarLista?: boolean; total?: number }) => {
        if (data.ok) {
          const visible = Boolean(data.mostrarLista)
          setShowLista(visible)
          setGuestCount(visible && typeof data.total === 'number' ? data.total : null)
        }
      })
      .catch(() => { })
  }, [])

  useEffect(() => {
    refreshGuestCount()
  }, [refreshGuestCount])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <main>
      <header className={`site-header ${scrolled ? 'is-scrolled' : ''}`}>
        <a className="brand" href="#inicio" aria-label="Cumpleaños de Gustavo, inicio">
          <span className="brand-mark">G</span>
          <span>
            GUSTAVO<span className="brand-muted">PARTY</span>
          </span>
        </a>
        <button
          className="mobile-menu"
          aria-label="Abrir menú"
          aria-expanded={mobileNavOpen}
          onClick={() => setMobileNavOpen(value => !value)}
        >
          {mobileNavOpen ? <X /> : <Menu />}
        </button>
        <nav className={mobileNavOpen ? 'nav-links nav-open' : 'nav-links'} aria-label="Navegación principal">
          <a href="#registro" onClick={closeNav}>
            Entrada gratis
          </a>
          {showLista && (
            <Link href="/lista" onClick={closeNav}>
              Lista de invitados{guestCount !== null ? ` (${guestCount})` : ''}
            </Link>
          )}
          <button
            type="button"
            className="nav-cta"
            onClick={() => {
              closeNav()
              setModalOpen(true)
            }}
          >
            Registrarme gratis <ArrowRight size={14} />
          </button>
        </nav>
      </header>

      <section className="hero" id="inicio">
        <div className="hero-image" />
        <div className="hero-overlay" />
        <div className="snow-layer snow-far" aria-hidden="true" />
        <div className="snow-layer snow-near" aria-hidden="true" />
        <div className="hero-content">
          <h1 className="hero-title">
            <span className="t-outline">Cumpleaños</span>
            <span className="t-party">
              <span className="t-neon">de Gustavo</span>
              <span className="t-bang">!</span>
              <span className="hero-sticker" aria-hidden="true">
                <small>Sáb</small>12 Dic
              </span>
            </span>
          </h1>
          <p className="hero-subtitle">
            Una noche para celebrar entre amigos. <strong>Juegos durante la fiesta y DJ en vivo</strong> para pasarla
            increíble de principio a fin.
          </p>
          <div className="event-meta">
            <div>
              <CalendarDays />
              <span>
                <small>FECHA</small>Sábado 12 de diciembre
              </span>
            </div>
            <div>
              <Clock3 />
              <span>
                <small>HORA</small>8:00 PM
              </span>
            </div>
            <div>
              <MapPin />
              <span>
                <small>LUGAR</small>Hacienda Nápoles, Socabaya
              </span>
            </div>
          </div>
          <div className="hero-actions">
            <button type="button" className="button button-primary button-lg" onClick={() => setModalOpen(true)}>
              Registrarme gratis <ArrowRight size={18} />
            </button>
            {showLista && (
              <Link href="/lista" className="button button-ghost button-lg">
                <Users size={17} /> Ver lista{guestCount !== null ? ` (${guestCount})` : ''}
              </Link>
            )}
          </div>
        </div>
        <div className="hero-side-label">GUSTAVO · 12 DIC · 2026</div>
      </section>

      <div className="ticker-wrap" aria-hidden="true">
        <div className="ticker ticker-back">
          <TickerTrack />
        </div>
        <div className="ticker ticker-front">
          <TickerTrack />
        </div>
      </div>

      <section className="tickets-section" id="registro">
        <div className="section-heading">
          <div>
            <Eyebrow>Lista oficial · Sin costo</Eyebrow>
            <h2>
              REGISTRA TU <span>ENTRADA.</span>
            </h2>
          </div>
          <p>
            La entrada es totalmente gratuita.
            <br className="desktop-break" /> Regístrate para obtener tu pase QR personal.
          </p>
        </div>

        <div className="single-ticket-wrap">
          <article className="ticket">
            <div className="ticket-main">
              <div className="ticket-head">
                <span>PASE PERSONAL · LISTA OFICIAL</span>
                <Ticket />
              </div>
              <h3 className="ticket-name">
                Pase de<em>Invitado</em>
              </h3>
              <p className="ticket-tagline">
                Regístrate con tu nombre, celular y DNI para confirmar tu lugar y descargar tu pase en PDF.
              </p>
              <ul className="ticket-perks">
                <li>
                  <Check />
                  Ingreso gratuito al Cumpleaños de Gustavo
                </li>
                <li>
                  <Check />
                  Juegos y dinámicas durante la fiesta
                </li>
                <li>
                  <Check />
                  DJ en vivo desde las 8:00 PM en Hacienda Nápoles
                </li>
                <li>
                  <Check />
                  Código QR único + pase descargable en PDF
                </li>
              </ul>
            </div>
            <div className="ticket-tear" aria-hidden="true" />
            <div className="ticket-stub">
              <div className="ticket-price">GRATIS</div>
              <div className="ticket-admit">
                Pase
                <strong>1 persona</strong>
              </div>
              <div className="barcode" aria-hidden="true" />
              <button type="button" className="button button-outline" onClick={() => setModalOpen(true)}>
                Registrar mi asistencia <ArrowRight size={16} />
              </button>
            </div>
          </article>

          {showLista && (
            <div className="guest-list-cta">
              <span>
                {guestCount !== null
                  ? `Ya hay ${guestCount} ${guestCount === 1 ? 'invitado confirmado' : 'invitados confirmados'} en la fiesta.`
                  : 'Revisa quiénes ya están anotados para el cumpleaños.'}
              </span>
              <Link href="/lista" className="text-link">
                Ver lista pública de invitados <ArrowRight size={15} />
              </Link>
            </div>
          )}
        </div>
      </section>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="brand footer-brand">
            <span className="brand-mark">G</span>
            <span>
              GUSTAVO<span className="brand-muted">PARTY</span>
            </span>
          </div>
          <div className="footer-event">
            <strong>CUMPLEAÑOS DE GUSTAVO</strong>
            <span>Sábado 12 de diciembre · 8:00 PM · Hacienda Nápoles</span>
          </div>
          <div className="footer-actions">
            {showLista && (
              <Link className="button button-outline" href="/lista">
                Lista de invitados
              </Link>
            )}
            <button type="button" className="button button-primary" onClick={() => setModalOpen(true)}>
              Registrarme gratis <ArrowRight size={16} />
            </button>
          </div>
        </div>
        <div className="footer-bottom">
          <span>CUMPLEAÑOS DE GUSTAVO · 2026</span>
          <a href="#inicio">VOLVER ARRIBA ↑</a>
          <span>JUEGOS · DJ EN VIVO · HACIENDA NÁPOLES</span>
        </div>
      </footer>

      {modalOpen && <RegisterModal showLista={showLista} onClose={closeModal} onRegistered={refreshGuestCount} />}
    </main>
  )
}
