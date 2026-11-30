import { useEffect, useState } from 'react'
import { actualizarHabilidad, obtenerMisHabilidades, publicarHabilidad } from '../api/habilidades'
import { obtenerCatalogo } from '../api/temas'
import { useSesion } from '../sesion/useSesion'
import { plural } from '../utilidades/formato'
import { BuscadorTema } from './BuscadorTema'
import { Aviso } from './ui/Aviso'
import { Boton } from './ui/Boton'
import { claseCampo, claseEtiqueta } from './ui/clases'
import { Ficha } from './ui/Ficha'
import { Tarjeta } from './ui/Tarjeta'
 
function CajaHabilidad({ habilidad, verificado, alCambiar }) {
  const [precio, setPrecio] = useState(String(habilidad.precio_por_bloque))
  const [editando, setEditando] = useState(false)
  const publicada = habilidad.estado === 'publicada'
 
  function cancelar() {
    setPrecio(String(habilidad.precio_por_bloque))
    setEditando(false)
  }

  async function guardarPrecio(evento) {
    evento.preventDefault()
    const listo = await alCambiar(habilidad.id, { precio_por_bloque: Number(precio) })
    if (listo) setEditando(false)
  }
 
  return (
    <li className="flex flex-col rounded-2xl border border-bruma p-4">
      <div className="flex items-start gap-3">
        <div className="mr-auto min-w-0 break-words">
          <p className="text-sm font-semibold">{habilidad.tema_nombre}</p>
          <p className="text-xs text-tinta/65">{plural(habilidad.precio_por_bloque, 'token', 'tokens')} por bloque</p>
        </div>
        <Ficha variante={publicada ? 'celeste' : 'gris'} className="shrink-0">
          {publicada ? 'Publicada' : 'Pausada'}
        </Ficha>
      </div>
      {verificado && !editando && (
        <div className="mt-auto flex flex-wrap gap-2 pt-3">
          <Boton
            tamano="chico"
            variante="secundario"
            onClick={() => setEditando(true)}
            aria-label={`Cambiar precio de ${habilidad.tema_nombre}`}
          >
            Cambiar precio
          </Boton>
          <Boton
            tamano="chico"
            variante="secundario"
            onClick={() => alCambiar(habilidad.id, { estado: publicada ? 'pausada' : 'publicada' })}
            aria-label={`${publicada ? 'Pausar' : 'Publicar'} ${habilidad.tema_nombre}`}
          >
            {publicada ? 'Pausar' : 'Publicar'}
          </Boton>
        </div>
      )}
      {editando && (
        <form onSubmit={guardarPrecio} className="mt-3 flex flex-wrap items-end gap-2">
          <label className={claseEtiqueta}>
            Nuevo precio por bloque
            <input
              type="number"
              min="1"
              required
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              className={claseCampo}
            />
          </label>
          <Boton type="submit" tamano="chico">
            Guardar precio
          </Boton>
          <Boton tamano="chico" variante="secundario" onClick={cancelar}>
            Cancelar
          </Boton>
        </form>
      )}
    </li>
  )
}
 
// Habilidades que enseña la persona, con su precio. Va en Mi cuenta.
export function MisHabilidades({ verificado }) {
  const { token } = useSesion()
  const [habilidades, setHabilidades] = useState(null)
  const [catalogo, setCatalogo] = useState([])
  const [temaId, setTemaId] = useState(null)
  const [precio, setPrecio] = useState('1')
  const [publicando, setPublicando] = useState(false)
  const [error, setError] = useState(null)
 
  useEffect(() => {
    let vigente = true
    Promise.all([obtenerMisHabilidades(token), obtenerCatalogo()])
      .then(([mias, temas]) => {
        if (!vigente) return
        setHabilidades(mias)
        setCatalogo(temas)
      })
      .catch((e) => {
        if (vigente) setError(e.message)
      })
    return () => {
      vigente = false
    }
  }, [token])
 
  async function publicar(evento) {
    evento.preventDefault()
    setError(null)
    setPublicando(true)
    try {
      const nueva = await publicarHabilidad(token, temaId, Number(precio))
      setHabilidades((actuales) => [...actuales, nueva])
      setTemaId(null)
      setPrecio('1')
    } catch (e) {
      setError(e.message)
    } finally {
      setPublicando(false)
    }
  }
 
  // Devuelve si se guardo, para que la fila sepa si cierra su formulario.
  async function cambiar(habilidadId, cambios) {
    setError(null)
    try {
      const nueva = await actualizarHabilidad(token, habilidadId, cambios)
      setHabilidades((actuales) => actuales.map((fila) => (fila.id === habilidadId ? nueva : fila)))
      return true
    } catch (e) {
      setError(e.message)
      return false
    }
  }
 
  const ofrecidos = new Set((habilidades ?? []).map((fila) => fila.tema_id))
 
  return (
    <Tarjeta className="mt-4 p-6">
      <h2 className="text-[17px]">Mis habilidades</h2>
      <p className="mt-1 text-xs text-tinta/65">El precio se define por habilidad, no por persona.</p>
 
      {error && (
        <Aviso tipo="error" className="mt-3">
          {error}
        </Aviso>
      )}
 
      {habilidades !== null && habilidades.length === 0 && (
        <p className="mt-3 text-sm text-tinta/65">Todavía no ofreces ninguna habilidad.</p>
      )}
      {habilidades !== null && habilidades.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {habilidades.map((habilidad) => (
            <CajaHabilidad key={habilidad.id} habilidad={habilidad} verificado={verificado} alCambiar={cambiar} />
          ))}
        </ul>
      )}
 
      {!verificado && habilidades !== null && (
        <p className="mt-4 text-sm text-tinta/80">Para enseñar necesitas verificar tu identidad.</p>
      )}
 
      {verificado && habilidades !== null && (
        <form onSubmit={publicar} className="mt-4 grid gap-3 border-t border-tinta/10 pt-4">
          <h3 className="text-[15px]">Agregar habilidad</h3>
          <BuscadorTema catalogo={catalogo} ofrecidos={ofrecidos} temaId={temaId} alElegir={setTemaId} />
          <label className={claseEtiqueta}>
            Precio por bloque de 15 minutos, en tokens
            <input
              type="number"
              min="1"
              required
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              className={claseCampo}
            />
          </label>
          <Boton type="submit" tamano="chico" disabled={publicando || !temaId} className="justify-self-start">
            {publicando ? 'Publicando…' : 'Publicar habilidad'}
          </Boton>
        </form>
      )}
    </Tarjeta>
  )
}