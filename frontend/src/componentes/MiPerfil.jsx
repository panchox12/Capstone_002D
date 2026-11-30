import { useEffect, useState } from 'react'
import { guardarPerfil, obtenerPerfil } from '../api/perfiles'
import { useSesion } from '../sesion/useSesion'
import { mesYAno } from '../utilidades/formato'
import { Reputacion } from './Reputacion'
import { Avatar } from './ui/Avatar'
import { Aviso } from './ui/Aviso'
import { Boton, BotonEnlace } from './ui/Boton'
import { claseCampo, claseEtiqueta } from './ui/clases'
import { Ficha } from './ui/Ficha'
import { Tarjeta } from './ui/Tarjeta'

const LARGO_BIOGRAFIA = 500

function FormularioPerfil({ perfil, alGuardar, alCancelar }) {
  const { token } = useSesion()
  const [biografia, setBiografia] = useState(perfil.biografia ?? '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)

  async function guardar(evento) {
    evento.preventDefault()
    setError(null)
    setGuardando(true)
    try {
      alGuardar(await guardarPerfil(token, { biografia }))
    } catch (e) {
      setError(e.message)
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} className="mt-4 grid gap-3 border-t border-tinta/10 pt-4">
      <label className={claseEtiqueta}>
        Cómo te presentas
        <textarea
          value={biografia}
          onChange={(e) => setBiografia(e.target.value)}
          maxLength={LARGO_BIOGRAFIA}
          rows={4}
          className={claseCampo}
        />
      </label>
      <p className="text-xs text-tinta/65">
        {biografia.length} / {LARGO_BIOGRAFIA} caracteres
      </p>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <div className="flex flex-wrap gap-3">
        <Boton type="submit" tamano="chico" disabled={guardando}>
          {guardando ? 'Guardando…' : 'Guardar perfil'}
        </Boton>
        <Boton tamano="chico" variante="secundario" disabled={guardando} onClick={alCancelar}>
          Cancelar
        </Boton>
      </div>
    </form>
  )
}

// Datos de la cuenta y del perfil publico en una sola tarjeta. Va en Mi cuenta.
export function MiPerfil({ verificado }) {
  const { usuario } = useSesion()
  const [perfil, setPerfil] = useState(null)
  const [editando, setEditando] = useState(false)
  const [exito, setExito] = useState(false)
  const activa = usuario.estado_cuenta === 'activa'

  // Una cuenta sin confirmar todavia no tiene perfil publico
  useEffect(() => {
    if (!activa) return undefined
    let vigente = true
    obtenerPerfil(usuario.id)
      .then((datos) => {
        if (vigente) setPerfil(datos)
      })
      .catch(() => {})
    return () => {
      vigente = false
    }
  }, [activa, usuario.id])

  function guardado(datos) {
    setPerfil(datos)
    setEditando(false)
    setExito(true)
  }

  return (
    <Tarjeta className="p-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar nombre={usuario.nombre_visible} tamano="grande" />
        <div className="mr-auto min-w-0">
          <p className="font-semibold break-words">{usuario.correo}</p>
          {perfil && <Reputacion perfil={perfil} />}
          <p className="text-[13px] text-tinta/65">En Cachai desde {mesYAno(usuario.creado_en)}</p>
        </div>
        {verificado && <Ficha>Identidad verificada</Ficha>}
      </div>

      {perfil && !editando && (
        <div className="mt-4 border-t border-tinta/10 pt-4">
          <p className={`text-sm break-words whitespace-pre-line ${perfil.biografia ? '' : 'text-tinta/65'}`}>
            {perfil.biografia || 'Todavía no escribes tu presentación.'}
          </p>
          {exito && (
            <Aviso tipo="exito" className="mt-3">
              Guardamos tu perfil.
            </Aviso>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <Boton
              tamano="chico"
              onClick={() => {
                setExito(false)
                setEditando(true)
              }}
            >
              Editar perfil
            </Boton>
            <BotonEnlace to={`/u/${perfil.enlace_personalizado ?? usuario.id}`} tamano="chico" variante="secundario">
              Ver mi perfil público
            </BotonEnlace>
          </div>
        </div>
      )}
      {perfil && editando && (
        <FormularioPerfil perfil={perfil} alGuardar={guardado} alCancelar={() => setEditando(false)} />
      )}
    </Tarjeta>
  )
}
