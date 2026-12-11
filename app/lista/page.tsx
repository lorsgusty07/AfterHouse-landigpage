'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, CalendarDays, Clock3, Loader2, MapPin, RefreshCw, Search, Ticket, Users } from 'lucide-react'
import type { PublicInvitado } from '@/lib/cumple'

export default function ListaPublicaPage() {
  const [invitados, setInvitados] = useState<PublicInvitado[]>([])
  const [mostrarLista, setMostrarLista] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')

  const loadList = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/invitados', { cache: 'no-store' })
      const data = (await res.json()) as {
        ok?: boolean
        mostrarLista?: boolean
        invitados?: PublicInvitado[]
        error?: string
      }
      if (!res.ok || !data.ok) {
        setError(data.error || 'No se pudo cargar la lista de invitados.')
        return
      }
      setMostrarLista(data.mostrarLista ?? true)
      setInvitados(data.invitados ?? [])
    } catch {
      setError('Error de conexión al cargar la lista.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadList()
  }, [loadList])

  const filtered = invitados.filter(item =>
    !query.trim() ? true : item.nombrePublico.toLowerCase().includes(query.trim().toLowerCase())
  )

  return (
    <div className="lista-page">
      <header className="lista-header">
        <Link href="/" className="brand">
          <span className="brand-mark">G</span>
          <span>
            GUSTAVO<span className="brand-muted">PARTY</span>
          </span>
        </Link>
        <div className="lista-header-actions">
          <Link href="/" className="button button-outline">
            <ArrowLeft size={15} /> Inicio
          </Link>
          <Link href="/#registro" className="button button-primary">
            <Ticket size={15} /> Registrarme gratis
          </Link>
        </div>
      </header>

      <main className="lista-main">
        <section className="lista-hero">
          <p className="eyebrow">
            <span />
            Lista pública · Cumpleaños de Gustavo
          </p>
          <h1>
            INVITADOS <span>CONFIRMADOS.</span>
          </h1>
          <div className="lista-meta">
            <span>
              <CalendarDays size={15} /> Sábado 12 de diciembre
            </span>
            <span>
              <Clock3 size={15} /> 8:00 PM
            </span>
            <span>
              <MapPin size={15} /> Hacienda Nápoles, Socabaya
            </span>
          </div>
        </section>

        <section className="lista-bar">
          <div className="lista-count">
            <Users size={18} />
            <strong>{invitados.length}</strong>
            <span>{invitados.length === 1 ? 'registrado' : 'registrados'}</span>
          </div>

          <div className="lista-search">
            <Search size={16} />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Buscar en la lista..."
            />
          </div>

          <button
            type="button"
            className="button button-outline lista-refresh"
            onClick={loadList}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? 'spin-icon' : ''} /> Actualizar
          </button>
        </section>

        {error && <div className="lista-error">{error}</div>}

        {!loading && !mostrarLista ? (
          <div className="lista-empty">
            <span>La lista pública de invitados no está habilitada en este momento.</span>
            <Link href="/" className="button button-primary">
              Volver al inicio
            </Link>
          </div>
        ) : loading && invitados.length === 0 ? (
          <div className="lista-empty">
            <Loader2 size={24} className="spin-icon" />
            <span>Cargando invitados...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="lista-empty">
            <span>
              {invitados.length === 0
                ? 'Aún no hay invitados registrados. ¡Sé el primero en anotarte!'
                : 'Ningún invitado coincide con tu búsqueda.'}
            </span>
            {invitados.length === 0 && (
              <Link href="/#registro" className="button button-primary">
                Registrarme ahora
              </Link>
            )}
          </div>
        ) : (
          <section className="lista-grid" aria-label="Invitados registrados">
            {filtered.map(item => (
              <article key={item.id} className="lista-card">
                <span className="lista-num">#{String(item.numero).padStart(2, '0')}</span>
                <strong className="lista-name">{item.nombrePublico}</strong>
                <span className="lista-tag">Confirmado</span>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  )
}

