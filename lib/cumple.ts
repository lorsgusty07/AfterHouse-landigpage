export const CUMPLE_NODE = 'cumple_gustavo'
export const CUMPLE_CONFIG_NODE = 'cumple_gustavo_config'

export type CumpleConfig = {
  mostrarLista?: boolean
}

export type InvitadoInput = {
  nombres: string
  apellidos: string
  dni: string
  telefono: string
}

export type InvitadoRecord = {
  codigoQr: string
  escaneado: boolean
  escaneadoEn: string | null
  nombres: string
  apellidos: string
  dni: string
  telefono: string
  creadoEn: string
  timestamp: number
}

export type PublicInvitado = {
  id: string
  numero: number
  nombrePublico: string
  creadoEn: string
  timestamp: number
}

const COMPOUND_PARTICLES = new Set(['de', 'del', 'la', 'las', 'los', 'san', 'santa'])

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizePhone(value: string): string {
  return value.replace(/\D/g, '')
}

export function normalizeFullName(nombres: string, apellidos: string): string {
  return normalizeText(`${nombres} ${apellidos}`)
}

function titleCaseWord(word: string): string {
  if (!word) return ''
  const lower = word.toLowerCase()
  return lower.charAt(0).toUpperCase() + lower.slice(1)
}

function groupSurnames(rawApellidos: string): string[] {
  const words = rawApellidos.trim().split(/\s+/).filter(Boolean)
  const units: string[] = []
  let buffer: string[] = []

  for (const w of words) {
    const cleanLower = normalizeText(w)
    if (COMPOUND_PARTICLES.has(cleanLower)) {
      buffer.push(titleCaseWord(w))
    } else {
      buffer.push(titleCaseWord(w))
      units.push(buffer.join(' '))
      buffer = []
    }
  }

  if (buffer.length > 0) {
    if (units.length > 0) {
      units[units.length - 1] = `${units[units.length - 1]} ${buffer.join(' ')}`
    } else {
      units.push(buffer.join(' '))
    }
  }

  return units
}

/**
 * Formato público:
 * Primer nombre + inicial del segundo nombre (si tiene) + primer apellido + inicial del segundo apellido (si tiene).
 * Ej: "Gustavo Alonso" + "Ccama Marron" -> "Gustavo A. Ccama M."
 */
export function formatPublicGuestName(nombres: string, apellidos: string): string {
  const givenWords = nombres.trim().split(/\s+/).filter(Boolean)
  const surnameUnits = groupSurnames(apellidos)

  const parts: string[] = []

  if (givenWords[0]) {
    parts.push(titleCaseWord(givenWords[0]))
  }
  if (givenWords[1]) {
    parts.push(`${givenWords[1].charAt(0).toUpperCase()}.`)
  }

  if (surnameUnits[0]) {
    parts.push(surnameUnits[0])
  }
  if (surnameUnits[1]) {
    const secondWords = surnameUnits[1].split(/\s+/).filter(Boolean)
    const mainWord = secondWords[secondWords.length - 1] || surnameUnits[1]
    parts.push(`${mainWord.charAt(0).toUpperCase()}.`)
  }

  return parts.join(' ').trim() || 'Invitado'
}

export function validateInvitadoInput(input: Partial<InvitadoInput>): string | null {
  const nombres = (input.nombres || '').trim()
  const apellidos = (input.apellidos || '').trim()
  const dni = (input.dni || '').trim()
  const telefono = normalizePhone(input.telefono || '')

  if (nombres.length < 2) return 'Ingresa tus nombres.'
  if (apellidos.length < 2) return 'Ingresa tus apellidos.'
  if (!/^\d{8}$/.test(dni)) return 'El DNI debe tener exactamente 8 dígitos.'
  if (telefono.length < 9) return 'Ingresa un número de celular válido (mínimo 9 dígitos).'

  return null
}

export function findExistingInvitadoDuplicate(
  input: InvitadoInput,
  existing: Record<string, InvitadoRecord> | null
): string | null {
  if (!existing) return null

  const targetDni = input.dni.trim()
  const targetPhone = normalizePhone(input.telefono)
  const targetName = normalizeFullName(input.nombres, input.apellidos)

  for (const item of Object.values(existing)) {
    if (!item) continue
    if (item.dni && String(item.dni).trim() === targetDni) {
      return `El DNI ${targetDni} ya está registrado en la lista de invitados.`
    }
    if (item.telefono && normalizePhone(String(item.telefono)) === targetPhone) {
      return `El celular ${input.telefono} ya está registrado en la lista de invitados.`
    }
    if (item.nombres && item.apellidos && normalizeFullName(item.nombres, item.apellidos) === targetName) {
      return `"${input.nombres.trim()} ${input.apellidos.trim()}" ya se encuentra en la lista de invitados.`
    }
  }

  return null
}

