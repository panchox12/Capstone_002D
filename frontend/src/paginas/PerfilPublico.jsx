import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { obtenerPerfil } from '../api/perfiles'
import { enviarSolicitud } from '../api/solicitudes'
import { FormularioSolicitud } from '../componentes/FormularioSolicitud'
import { Reputacion } from '../componentes/Reputacion'
import { Avatar } from '../componentes/ui/Avatar'
import { Aviso } from '../componentes/ui/Aviso'
import { Boton, BotonEnlace } from '../componentes/ui/Boton'
import { Ficha } from '../componentes/ui/Ficha'
import { Tarjeta } from '../componentes/ui/Tarjeta'
import { useSaldo } from '../saldo/useSaldo'
import { useSesion } from '../sesion/useSesion'
import { plural } from '../utilidades/formato'
 
function CajaHabilidad({ habilidad, perfil, puedePedir, alPedir }) {
  const [abierta, setAbierta] = useState(false)

  // Con el formulario abierto, la caja ocupa el ancho completo
  return (
    <li className={`flex flex-col rounded-2xl border border-bruma p-4 ${abierta ? 'sm:col-span-2' : ''}`}>
      <p className="text-sm font-semibold break-words">{habilidad.tema_nombre}</p>
      <p className="mt-0.5 text-xs text-tinta/65">
        {plural(habilidad.precio_por_bloque, 'token', 'tokens')} por bloque de 15 minutos
      </p>
      {puedePedir && !abierta && (
        <div className="mt-auto pt-3">
          <Boton
            tamano="chico"
            onClick={() => setAbierta(true)}
            aria-label={`Pedir ayuda con ${habilidad.tema_nombre}`}
          >
            Pedir ayuda
          </Boton>
        </div>
      )}
      {abierta && (
        <FormularioSolicitud
          tutorNombre={perfil.nombre_visible}
          enLinea={perfil.en_linea}
          precio={habilidad.precio_por_bloque}
          alEnviar={(mensaje) => alPedir(habilidad, mensaje)}
        />
      )}
    </li>
  )
}

// Publico: quien llega desde el buscador o desde un enlace ve al tutor antes de pedirle ayuda.
export function PerfilPublico() {
  const { identificador } = useParams()
  const { usuario, token } = useSesion()
  const { actualizar } = useSaldo()
  const navegar = useNavigate()
  const [perfil, setPerfil] = useState(null)
  const [error, setError] = useState(null)
 
  useEffect(() => {
    let vigente = true
    obtenerPerfil(identificador)
      .then((datos) => {
        if (!vigente) return
        setError(null)
        setPerfil(datos)
      })
      .catch((e) => {
        if (vigente) setError(e.message)
      })
    return () => {
      vigente = false
    }
  }, [identificador])
 
  async function pedirAyuda(habilidad, mensaje) {
    const solicitud = await enviarSolicitud(token, habilidad.id, mensaje)
    actualizar()
    const aviso =
      solicitud.modalidad === 'en_vivo'
        ? `Le enviaste tu duda a ${perfil.nombre_visible}. Tiene 5 minutos para responder.`
        : `Le enviaste tu duda a ${perfil.nombre_visible}. Te avisamos cuando responda.`
    navegar('/solicitudes', { state: { aviso } })
  }
 
  if (error) return <Aviso tipo="error">{error}</Aviso>
  if (!perfil) {
    return (
      <p role="status" className="text-sm text-tinta/65">
        Cargando perfil…
      </p>
    )
  }
 
  const propio = usuario?.id === perfil.usuario_id
 
  return (
    <section className="max-w-3xl">
      <Tarjeta className="flex flex-wrap items-start gap-4 p-6">
        <Avatar nombre={perfil.nombre_visible} tamano="grande" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl">{perfil.nombre_visible}</h1>
            <Ficha variante={perfil.en_linea ? 'celeste' : 'gris'}>{perfil.en_linea ? 'En línea' : 'Desconectado'}</Ficha>
          </div>
          <Reputacion perfil={perfil} />
          {perfil.biografia && <p className="mt-3 text-sm break-words whitespace-pre-line">{perfil.biografia}</p>}
        </div>
        {propio && (
          <BotonEnlace to="/mi-cuenta" tamano="chico" variante="secundario">
            Editar mi perfil
          </BotonEnlace>
        )}
      </Tarjeta>
 
      <Tarjeta className="mt-4 p-6">
        <h2 className="text-[17px]">En qué te puede ayudar</h2>
        {perfil.habilidades.length === 0 && (
          <p className="mt-3 text-sm text-tinta/65">Todavía no ofrece habilidades.</p>
        )}
        {perfil.habilidades.length > 0 && (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {perfil.habilidades.map((habilidad) => (
              <CajaHabilidad
                key={habilidad.id}
                habilidad={habilidad}
                perfil={perfil}
                puedePedir={Boolean(usuario) && !propio}
                alPedir={pedirAyuda}
              />
            ))}
          </ul>
        )}
        {!usuario && perfil.habilidades.length > 0 && (
          <BotonEnlace to="/ingresar" state={{ desde: `/u/${identificador}` }} tamano="chico" className="mt-4">
            Ingresa para pedir ayuda
          </BotonEnlace>
        )}
      </Tarjeta>
    </section>
  )
}