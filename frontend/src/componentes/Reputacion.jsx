import { plural } from '../utilidades/formato'

// Igual al valor inicial de sesiones_minimas_para_estrellas.
export const MINIMO_VALORACIONES = 5

// Reputacion de un perfil. La usan el perfil publico y Mi cuenta.
export function Reputacion({ perfil }) {
  if (perfil.total_evaluaciones < MINIMO_VALORACIONES) {
    return <p className="text-[13px] text-tinta/65">Usuario nuevo</p>
  }
  const promedio = Number(perfil.reputacion_promedio).toFixed(1).replace('.', ',')
  return (
    <p className="text-[13px] text-tinta/65">
      ★ {promedio} · {plural(perfil.total_evaluaciones, 'sesión valorada', 'sesiones valoradas')}
    </p>
  )
}
