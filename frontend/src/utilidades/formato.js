/*
 * Formato chileno para mostrar montos y fechas.
 */

const PESOS = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' })

export function pesos(monto) {
  return PESOS.format(monto)
}

export function fechaCorta(iso) {
  return new Date(iso).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Mes y año, para fechas donde el dia no aporta: "septiembre de 2026".
export function mesYAno(iso) {
  return new Date(iso).toLocaleDateString('es-CL', { month: 'long', year: 'numeric' })
}

export function fechaYHora(iso) {
  return new Date(iso).toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}

// Para comparar textos sin importar tildes ni mayusculas.
export function sinTildes(texto) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

const MILISEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000

// Redondea hacia arriba: si vence en 2 horas, cuenta 1 dia.
export function diasHasta(iso, ahora = Date.now()) {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - ahora) / MILISEGUNDOS_POR_DIA))
}

export function plural(cantidad, singular, varios) {
  return `${cantidad} ${cantidad === 1 ? singular : varios}`
}
// 290 segundos -> "4:50"; 3 horas o mas -> "3 h 5 min".
export function tiempoRestante(segundos) {
  if (segundos >= 3600) {
    return `${Math.floor(segundos / 3600)} h ${Math.floor((segundos % 3600) / 60)} min`
  }
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}
