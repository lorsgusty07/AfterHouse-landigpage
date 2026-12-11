'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Loader2,
  Lock,
  LogOut,
  QrCode,
  RefreshCw,
  Search,
  Users,
  XCircle,
} from 'lucide-react'
import type { InvitadoRecord } from '@/lib/cumple'
import './dashboard.css'

type InvitadoItem = InvitadoRecord & { id: string }
type Stats = {
  totalRegistrados: number
  totalEscaneados: number
  totalPendientes: number
}

type ScanResult = {
  status: 'ok' | 'already_scanned' | 'not_found' | 'error'
  message: string
  invitadoId?: string
  invitado?: InvitadoRecord
}

function formatDate(iso?: string | null) {
  if (!iso) return '—'
  try {
    return new Intl.DateTimeFormat('es-PE', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

export default function DashboardPage() {
  const [checkingAuth, setCheckingAuth] = useState(true)
  const [authenticated, setAuthenticated] = useState(false)

  // Login form
  const [usuario, setUsuario] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loggingIn, setLoggingIn] = useState(false)

  // Dashboard state
  const [tab, setTab] = useState<'invitados' | 'escaner'>('invitados')
  const [loadingData, setLoadingData] = useState(false)
  const [dataError, setDataError] = useState('')
  const [stats, setStats] = useState<Stats | null>(null)
  const [invitados, setInvitados] = useState<InvitadoItem[]>([])
  const [mostrarLista, setMostrarLista] = useState(true)
  const [togglingLista, setTogglingLista] = useState(false)
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'scanned'>('all')

  // Scanner state
  const [cameraActive, setCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [manualCode, setManualCode] = useState('')
  const [scanningApi, setScanningApi] = useState(false)
  const [scanResult, setScanResult] = useState<ScanResult | null>(null)
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null)
  const scanBusyRef = useRef(false)

  const fetchAll = useCallback(async () => {
    setLoadingData(true)
    setDataError('')
    try {
      const res = await fetch('/api/admin/entradas', { cache: 'no-store' })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      const data = (await res.json()) as {
        ok?: boolean
        mostrarLista?: boolean
        stats?: Stats
        invitados?: InvitadoItem[]
        error?: string
      }
      if (!res.ok || !data.ok) {
        setDataError(data.error || 'Error al cargar los invitados.')
        return
      }
      setMostrarLista(data.mostrarLista ?? true)
      setStats(data.stats ?? null)
      setInvitados(data.invitados ?? [])
    } catch {
      setDataError('Error de conexión con el servidor.')
    } finally {
      setLoadingData(false)
    }
  }, [])

  useEffect(() => {
    fetch('/api/admin/login', { cache: 'no-store' })
      .then(r => r.json())
      .then((data: { authenticated?: boolean }) => {
        if (data.authenticated) {
          setAuthenticated(true)
          fetchAll()
        }
      })
      .catch(() => {})
      .finally(() => setCheckingAuth(false))
  }, [fetchAll])

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current
    scannerRef.current = null
    setCameraActive(false)
    if (instance) {
      try {
        await instance.stop()
      } catch {
        // already stopped
      }
      try {
        instance.clear()
      } catch {
        // ignore
      }
    }
  }, [])

  useEffect(() => {
    if (tab !== 'escaner') {
      stopCamera()
    }
    return () => {
      stopCamera()
    }
  }, [tab, stopCamera])

  const verifyCode = useCallback(
    async (codigo: string) => {
      const trimmed = codigo.trim()
      if (!trimmed || scanBusyRef.current) return
      scanBusyRef.current = true
      setScanningApi(true)
      setScanResult(null)
      try {
        const res = await fetch('/api/admin/escanear', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ codigo: trimmed }),
        })
        if (res.status === 401) {
          setAuthenticated(false)
          return
        }
        const data = (await res.json()) as ScanResult
        setScanResult(data)
        if (data.status === 'ok') {
          fetchAll()
        }
      } catch {
        setScanResult({ status: 'error', message: 'Error de red al validar el código.' })
      } finally {
        setScanningApi(false)
      }
    },
    [fetchAll]
  )

  const startCamera = async () => {
    setCameraError('')
    setScanResult(null)
    scanBusyRef.current = false
    await stopCamera()

    try {
      const { Html5Qrcode } = await import('html5-qrcode')
      const qr = new Html5Qrcode('qr-reader')
      scannerRef.current = qr
      setCameraActive(true)
      await qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        decodedText => {
          if (scanBusyRef.current) return
          stopCamera()
          verifyCode(decodedText)
        },
        () => {}
      )
    } catch (err) {
      setCameraActive(false)
      scannerRef.current = null
      const msg = err instanceof Error ? err.message : 'No se pudo acceder a la cámara.'
      setCameraError(`No se pudo iniciar la cámara (${msg}). Puedes usar el campo manual abajo.`)
    }
  }

  const resetForNextScan = () => {
    setScanResult(null)
    setManualCode('')
    scanBusyRef.current = false
  }

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoginError('')
    setLoggingIn(true)
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, password }),
      })
      const data = (await res.json()) as { ok?: boolean; error?: string }
      if (!res.ok || !data.ok) {
        setLoginError(data.error || 'Credenciales inválidas.')
        return
      }
      setAuthenticated(true)
      setPassword('')
      fetchAll()
    } catch {
      setLoginError('Error de conexión.')
    } finally {
      setLoggingIn(false)
    }
  }

  const handleToggleLista = async () => {
    if (togglingLista) return
    const next = !mostrarLista
    setMostrarLista(next)
    setTogglingLista(true)
    try {
      const res = await fetch('/api/admin/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mostrarLista: next }),
      })
      if (res.status === 401) {
        setAuthenticated(false)
        return
      }
      if (!res.ok) {
        setMostrarLista(!next)
        setDataError('No se pudo actualizar la visibilidad de la lista.')
      }
    } catch {
      setMostrarLista(!next)
      setDataError('Error de conexión al cambiar el switch.')
    } finally {
      setTogglingLista(false)
    }
  }

  const handleLogout = async () => {
    await stopCamera()
    await fetch('/api/admin/login', { method: 'DELETE' })
    setAuthenticated(false)
    setInvitados([])
    setStats(null)
  }

  const filteredInvitados = invitados.filter(item => {
    if (statusFilter === 'scanned' && !item.escaneado) return false
    if (statusFilter === 'pending' && item.escaneado) return false
    if (!query.trim()) return true
    const q = query.trim().toLowerCase()
    return (
      `${item.nombres} ${item.apellidos}`.toLowerCase().includes(q) ||
      (item.dni || '').includes(q) ||
      (item.telefono || '').includes(q) ||
      (item.codigoQr || '').toLowerCase().includes(q)
    )
  })

  if (checkingAuth) {
    return (
      <div className="dash-center">
        <Loader2 size={28} className="spin-icon" />
      </div>
    )
  }

  if (!authenticated) {
    return (
      <div className="dash-center">
        <form className="dash-login-card" onSubmit={handleLogin}>
          <div className="dash-login-brand">
            <span className="brand-mark">G</span>
            <div>
              <strong>CUMPLEAÑOS DE GUSTAVO</strong>
              <small>Panel de control y escáner</small>
            </div>
          </div>
          <h1>Iniciar sesión</h1>
          <label className="form-field">
            <span>Usuario</span>
            <input
              type="text"
              value={usuario}
              onChange={e => setUsuario(e.target.value)}
              placeholder="admin"
              autoComplete="username"
              required
            />
          </label>
          <label className="form-field">
            <span>Contraseña</span>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              autoComplete="current-password"
              required
            />
          </label>
          {loginError && <p className="form-error">{loginError}</p>}
          <button type="submit" className="button button-primary dash-login-btn" disabled={loggingIn}>
            {loggingIn ? <Loader2 size={16} className="spin-icon" /> : <Lock size={15} />}
            {loggingIn ? 'Ingresando...' : 'Ingresar al panel'}
          </button>
        </form>
      </div>
    )
  }

  return (
    <div className="dash-shell">
      <header className="dash-header">
        <div className="dash-header-left">
          <Link href="/" className="brand">
            <span className="brand-mark">G</span>
            <span>
              GUSTAVO<span className="brand-muted">ADMIN</span>
            </span>
          </Link>
          <nav className="dash-tabs" aria-label="Secciones del panel">
            <button
              type="button"
              className={`dash-tab ${tab === 'invitados' ? 'is-active' : ''}`}
              onClick={() => setTab('invitados')}
            >
              <Users size={15} /> Invitados ({stats?.totalRegistrados ?? 0})
            </button>
            <button
              type="button"
              className={`dash-tab ${tab === 'escaner' ? 'is-active' : ''}`}
              onClick={() => setTab('escaner')}
            >
              <QrCode size={15} /> Escáner QR
            </button>
          </nav>
        </div>
        <div className="dash-header-actions">
          <Link href="/lista" className="dash-icon-btn">
            <ExternalLink size={15} />
            <span>Lista pública</span>
          </Link>
          <button type="button" className="dash-icon-btn" onClick={fetchAll} disabled={loadingData} title="Actualizar">
            <RefreshCw size={15} className={loadingData ? 'spin-icon' : ''} />
            <span>Actualizar</span>
          </button>
          <button type="button" className="dash-icon-btn dash-logout" onClick={handleLogout}>
            <LogOut size={15} />
            <span>Salir</span>
          </button>
        </div>
      </header>

      <main className="dash-main">
        {dataError && <div className="dash-alert-error">{dataError}</div>}

        {tab === 'invitados' ? (
          <>
            <section className="dash-switch-card">
              <div>
                <strong>Mostrar botón &ldquo;Ver lista&rdquo; en la página</strong>
                <small>
                  {mostrarLista
                    ? 'Encendido · Los visitantes ven el botón y pueden abrir /lista.'
                    : 'Deshabilitado · El botón y la lista pública están ocultos.'}
                </small>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={mostrarLista}
                disabled={togglingLista}
                className={`dash-switch ${mostrarLista ? 'is-on' : ''}`}
                onClick={handleToggleLista}
              >
                <span className="dash-switch-thumb" />
              </button>
            </section>

            <section className="dash-kpis" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
              <article className="dash-kpi dash-kpi-highlight">
                <div className="dash-kpi-head">
                  <span>Total registrados</span>
                  <Users size={18} />
                </div>
                <strong>{stats?.totalRegistrados ?? 0}</strong>
                <small>Invitados en cumple_gustavo</small>
              </article>

              <article className="dash-kpi">
                <div className="dash-kpi-head">
                  <span>Ya ingresaron</span>
                  <CheckCircle2 size={18} />
                </div>
                <strong>
                  {stats?.totalEscaneados ?? 0}
                  <span>/{stats?.totalRegistrados ?? 0}</span>
                </strong>
                <small>Pases QR escaneados</small>
              </article>

              <article className="dash-kpi">
                <div className="dash-kpi-head">
                  <span>Por llegar</span>
                  <Clock3 size={18} />
                </div>
                <strong>{stats?.totalPendientes ?? 0}</strong>
                <small>Pendientes de ingreso</small>
              </article>
            </section>

            <section className="dash-toolbar">
              <div className="dash-search">
                <Search size={16} />
                <input
                  type="text"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Buscar por nombre, DNI, celular o código QR..."
                />
              </div>
              <div className="dash-filters">
                {(['all', 'pending', 'scanned'] as const).map(f => (
                  <button
                    key={f}
                    type="button"
                    className={`dash-filter ${statusFilter === f ? 'is-active' : ''}`}
                    onClick={() => setStatusFilter(f)}
                  >
                    {f === 'all' ? 'Todos' : f === 'pending' ? 'Pendientes' : 'Ingresaron'}
                  </button>
                ))}
              </div>
            </section>

            <section className="dash-list">
              {loadingData && invitados.length === 0 ? (
                <div className="dash-empty">Cargando invitados...</div>
              ) : filteredInvitados.length === 0 ? (
                <div className="dash-empty">No hay invitados que coincidan con la búsqueda.</div>
              ) : (
                filteredInvitados.map(item => (
                  <article key={item.id} className={`dash-entry ${item.escaneado ? 'is-scanned' : ''}`}>
                    <div className="dash-entry-top">
                      <div className="dash-entry-title">
                        <span className={`dash-badge ${item.escaneado ? 'badge-ok' : 'badge-pending'}`}>
                          {item.escaneado ? '✓ Escaneado · Ingresó' : 'Pendiente de ingreso'}
                        </span>
                        <h3>
                          {item.nombres} {item.apellidos}
                        </h3>
                        <code>{item.codigoQr || item.id}</code>
                      </div>
                      <div className="dash-entry-meta">
                        <span>DNI {item.dni} · Cel. {item.telefono}</span>
                        <small>
                          Registro: {formatDate(item.creadoEn)}
                          {item.escaneadoEn ? ` · Ingresó: ${formatDate(item.escaneadoEn)}` : ''}
                        </small>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </section>
          </>
        ) : (
          <section className="dash-scanner-wrap">
            <div className="dash-scanner-card">
              <div className="dash-scanner-head">
                <div>
                  <h2>Escáner de acceso</h2>
                  <p>Apunta la cámara al código QR del pase de invitado para registrar su ingreso.</p>
                </div>
                {!cameraActive ? (
                  <button type="button" className="button button-primary" onClick={startCamera}>
                    <Camera size={16} /> Activar cámara
                  </button>
                ) : (
                  <button type="button" className="button button-outline" onClick={stopCamera}>
                    <CameraOff size={16} /> Detener cámara
                  </button>
                )}
              </div>

              <div className={`qr-reader-frame ${cameraActive ? 'is-active' : ''}`}>
                <div id="qr-reader" />
                {!cameraActive && !scanResult && (
                  <div className="qr-reader-placeholder">
                    <QrCode size={42} />
                    <span>Presiona &ldquo;Activar cámara&rdquo; para comenzar a escanear</span>
                  </div>
                )}
              </div>

              {cameraError && <p className="form-error">{cameraError}</p>}

              {scanningApi && (
                <div className="scan-loading">
                  <Loader2 size={20} className="spin-icon" /> Validando pase en Firebase...
                </div>
              )}

              {scanResult && (
                <div className={`scan-result scan-${scanResult.status}`}>
                  <div className="scan-result-head">
                    {scanResult.status === 'ok' ? (
                      <CheckCircle2 size={32} />
                    ) : scanResult.status === 'already_scanned' ? (
                      <AlertTriangle size={32} />
                    ) : (
                      <XCircle size={32} />
                    )}
                    <div>
                      <h3>
                        {scanResult.status === 'ok'
                          ? 'ACCESO PERMITIDO'
                          : scanResult.status === 'already_scanned'
                            ? 'YA FUE ESCANEADO'
                            : 'CÓDIGO NO VÁLIDO'}
                      </h3>
                      <p>{scanResult.message}</p>
                    </div>
                  </div>

                  {scanResult.invitado && (
                    <div className="scan-result-details">
                      <div className="scan-result-summary">
                        <span>
                          <strong>Invitado:</strong> {scanResult.invitado.nombres} {scanResult.invitado.apellidos}
                        </span>
                        <span>
                          <strong>DNI:</strong> {scanResult.invitado.dni}
                        </span>
                        <span>
                          <strong>Celular:</strong> {scanResult.invitado.telefono}
                        </span>
                        {scanResult.invitado.escaneadoEn && (
                          <span>
                            <strong>Escaneado:</strong> {formatDate(scanResult.invitado.escaneadoEn)}
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="scan-result-actions">
                    <button
                      type="button"
                      className="button button-primary"
                      onClick={() => {
                        resetForNextScan()
                        startCamera()
                      }}
                    >
                      <Camera size={16} /> Escanear siguiente
                    </button>
                    <button type="button" className="button button-outline" onClick={resetForNextScan}>
                      Limpiar
                    </button>
                  </div>
                </div>
              )}

              <form
                className="manual-scan-form"
                onSubmit={e => {
                  e.preventDefault()
                  scanBusyRef.current = false
                  verifyCode(manualCode)
                }}
              >
                <input
                  type="text"
                  value={manualCode}
                  onChange={e => setManualCode(e.target.value)}
                  placeholder="O ingresa el código QR manualmente (ej. GUS-...)"
                />
                <button type="submit" className="button button-outline" disabled={scanningApi || !manualCode.trim()}>
                  Validar código
                </button>
              </form>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
