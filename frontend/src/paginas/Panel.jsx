import { useCallback, useEffect, useState } from 'react'
import { obtenerPerfil } from '../api/perfiles'
import { obtenerSesiones } from '../api/sesiones'
import { obtenerEnviadas, obtenerRecibidas, responderSolicitud } from '../api/solicitudes'
import { useSaldo } from '../saldo/useSaldo'
import { useSesion } from '../sesion/useSesion'
import { MINIMO_VALORACIONES } from '../componentes/Reputacion'
import { TarjetaVideo } from '../componentes/TarjetaVideo'
import { Avatar } from '../componentes/ui/Avatar'
import { Aviso } from '../componentes/ui/Aviso'
import { Boton, BotonEnlace } from '../componentes/ui/Boton'
import { Tarjeta } from '../componentes/ui/Tarjeta'
import { diasHasta, plural, tiempoRestante } from '../utilidades/formato'

// Cada cuanto se vuelven a pedir las solicitudes pendientes.
const MILISEGUNDOS_ENTRE_REVISIONES = 15_000

// Cuantas sesiones se muestran en "Lo último que hiciste".
const SESIONES_RECIENTES = 3

function TarjetaGratis({ saldo }) {
  const lotes = saldo.lotes.filter((lote) => lote.tipo_saldo === 'gratis')
  const porcentaje = Math.min(100, Math.round((saldo.gratis / saldo.tope_saldo_gratis) * 100))

  return (
    <Tarjeta variante="celeste" className="flex-1 px-6 py-5">
      <p className="flex items-baseline gap-2">
        <span className="font-titulo text-[40px] leading-none font-extrabold">{saldo.gratis}</span>
        <span className="text-[13.5px] font-semibold">tokens gratuitos</span>
      </p>
      <div className="mt-3.5 mb-2 h-2.5 rounded-full bg-abismo/15" aria-hidden="true">
        <div className="h-full rounded-full bg-oceano" style={{ width: `${porcentaje}%` }} />
      </div>
      <p className="text-xs opacity-85">
        Vuelven a {saldo.tope_saldo_gratis} el lunes
        {lotes.length > 0 && ` · vencen en ${plural(diasHasta(lotes[0].fecha_vencimiento), 'día', 'días')}`}
      </p>
    </Tarjeta>
  )
}

function TarjetaPagados({ saldo }) {
  const lotes = saldo.lotes.filter((lote) => lote.tipo_saldo === 'pagado')
  // Un segmento por lote: el mas oscuro es el que vence antes
  const tonos = ['bg-grafito', 'bg-ceniza', 'bg-bruma']

  return (
    <Tarjeta variante="gris" className="flex-1 px-6 py-5">
      <p className="flex items-baseline gap-2">
        <span className="font-titulo text-[40px] leading-none font-extrabold">{saldo.pagado}</span>
        <span className="text-[13.5px] font-semibold">tokens pagados</span>
      </p>
      <div className="mt-3.5 mb-2 flex h-2.5 gap-1.5" aria-hidden="true">
        {lotes.length === 0 ? (
          <span className="flex-1 rounded-full bg-bruma" />
        ) : (
          lotes.map((lote, i) => (
            <span
              key={lote.id}
              className={`rounded-full ${tonos[Math.min(i, tonos.length - 1)]}`}
              style={{ flexGrow: lote.cantidad_restante }}
            />
          ))
        )}
      </div>
      <p className="text-xs text-tinta/65">
        {lotes.length === 0
          ? 'Sin tokens pagados por ahora'
          : `${plural(lotes.length, 'lote', 'lotes')} · el más cercano vence en ${plural(diasHasta(lotes[0].fecha_vencimiento), 'día', 'días')}`}
      </p>
    </Tarjeta>
  )
}

// Una solicitud pendiente: la que te enviaron o la que enviaste.
function FilaEspera({ solicitud, rol, segundosPasados, alResponder, ocupada }) {
  const recibida = rol === 'tutor'
  const otra = recibida ? solicitud.aprendiz : solicitud.tutor
  const restantes = Math.max(0, solicitud.segundos_restantes - segundosPasados)
  const precio = plural(solicitud.precio_bloque, 'token', 'tokens')

  // En vivo los tokens quedan retenidos al enviar; diferida se retiene recien al aceptar
  const detalle = recibida
    ? `“${solicitud.mensaje}”`
    : solicitud.modalidad === 'en_vivo'
      ? `${solicitud.tema_nombre} · ${plural(solicitud.precio_bloque, 'token retenido', 'tokens retenidos')}`
      : `${solicitud.tema_nombre} · ${precio} por bloque`

  return (
    <Tarjeta como="article" className="flex flex-wrap items-center gap-4 px-5 py-4">
      <Avatar nombre={otra.nombre_visible} color={recibida ? 'celeste' : 'gris'} />
      <div className="mr-auto min-w-0">
        <h3 className="text-[15px]">
          {recibida
            ? `${otra.nombre_visible} te pidió ayuda con ${solicitud.tema_nombre}`
            : `Le escribiste a ${otra.nombre_visible}`}
        </h3>
        <p className="truncate text-xs text-tinta/65">{detalle}</p>
      </div>
      <div className="text-right">
        <p className="font-reloj text-lg font-semibold">{tiempoRestante(restantes)}</p>
        <p className="text-[11px] text-tinta/65">{recibida ? 'para responder' : 'restante'}</p>
      </div>
      {recibida ? (
        <Boton tamano="chico" disabled={ocupada} onClick={() => alResponder(solicitud, 'aceptar')}>
          Aceptar · {precio}
        </Boton>
      ) : (
        <Boton
          tamano="chico"
          variante="secundario"
          disabled={ocupada}
          onClick={() => alResponder(solicitud, 'cancelar')}
        >
          Cancelar
        </Boton>
      )}
    </Tarjeta>
  )
}

// Ultimas sesiones con cobro: lo que pagaste en negativo y lo que ganaste en positivo.
function UltimasSesiones({ sesiones, usuarioId }) {
  if (sesiones.length === 0) {
    return (
      <Tarjeta className="p-5 text-sm text-tinta/65">
        Todavía no tienes sesiones. Cuando ayudes a alguien o te ayuden, aparecen aquí.
      </Tarjeta>
    )
  }

  return (
    <Tarjeta className="divide-y divide-niebla px-5 py-1">
      {sesiones.map((sesion) => {
        const soyTutor = sesion.tutor.id === usuarioId
        const otra = soyTutor ? sesion.aprendiz : sesion.tutor
        const tokens = sesion.precio_bloque * sesion.bloques_cobrados
        return (
          <div key={sesion.id} className="grid grid-cols-[1fr_auto] items-center gap-x-4 py-3.5 sm:grid-cols-[1fr_1.2fr_auto]">
            <p className="text-sm font-semibold">{otra.nombre_visible}</p>
            <p className="col-start-1 text-xs text-tinta/65 sm:col-start-auto sm:text-sm">
              {sesion.tema_nombre} · {plural(sesion.bloques_cobrados, 'bloque', 'bloques')}
            </p>
            <p
              className={`col-start-2 row-span-2 row-start-1 font-reloj text-sm font-semibold sm:col-start-auto sm:row-span-1 ${soyTutor ? 'text-oceano' : ''}`}
            >
              {soyTutor ? `+${tokens}` : `−${tokens}`}
            </p>
          </div>
        )
      })}
    </Tarjeta>
  )
}

// Reputacion propia, la misma que ven los demas en el perfil publico.
function TarjetaReputacion({ perfil }) {
  return (
    <Tarjeta>
      <h2 className="mb-1.5 text-[15px]">Cómo te ven</h2>
      {perfil.total_evaluaciones === 0 ? (
        <p className="text-[12.5px] text-tinta/65">
          Todavía no tienes valoraciones. Aparecen cuando alguien califica una sesión contigo.
        </p>
      ) : perfil.total_evaluaciones < MINIMO_VALORACIONES ? (
        <p className="text-[12.5px] text-tinta/65">
          Llevas {plural(perfil.total_evaluaciones, 'valoración', 'valoraciones')}. Tu promedio se muestra desde
          la {MINIMO_VALORACIONES}.ª, igual que en tu perfil público.
        </p>
      ) : (
        <p className="flex items-baseline gap-2">
          <span className="font-titulo text-[34px] leading-none font-extrabold">
            {Number(perfil.reputacion_promedio).toFixed(1).replace('.', ',')}
          </span>
          <span className="text-xs text-tinta/65">· {plural(perfil.total_evaluaciones, 'valoración', 'valoraciones')}</span>
        </p>
      )}
    </Tarjeta>
  )
}

const MENSAJES = {
  aceptar: 'Aceptaste. La sala ya está abierta en Sesiones: tienen 5 minutos para conectarse.',
  cancelar: 'Cancelaste la solicitud. Tus tokens retenidos ya volvieron.',
}

// Inicio de quien tiene sesion.
export function Panel() {
  const { usuario, token } = useSesion()
  const { saldo, actualizar } = useSaldo()
  const activa = usuario.estado_cuenta === 'activa'
  const primerNombre = usuario.nombre_visible.split(' ')[0]

  const [recibidas, setRecibidas] = useState([])
  const [enviadas, setEnviadas] = useState([])
  const [sesiones, setSesiones] = useState(null)
  const [perfil, setPerfil] = useState(null)
  const [segundosPasados, setSegundosPasados] = useState(0)
  const [ocupada, setOcupada] = useState(null)
  const [mensaje, setMensaje] = useState(null)

  // Solo las pendientes: las demas se revisan en Solicitudes.
  const cargarSolicitudes = useCallback(
    () =>
      Promise.all([obtenerRecibidas(token), obtenerEnviadas(token)]).then(([nuevasRecibidas, nuevasEnviadas]) => {
        setRecibidas(nuevasRecibidas.filter((s) => s.estado === 'pendiente'))
        setEnviadas(nuevasEnviadas.filter((s) => s.estado === 'pendiente'))
        setSegundosPasados(0)
      }),
    [token],
  )

  const cargarSesiones = useCallback(
    () =>
      obtenerSesiones(token).then((lista) =>
        setSesiones(lista.filter((s) => s.estado === 'terminada' && s.bloques_cobrados > 0).slice(0, SESIONES_RECIENTES)),
      ),
    [token],
  )

  // Una cuenta sin confirmar todavia no puede consultar nada de esto.
  // Si algo falla, el inicio se muestra igual con lo que haya.
  useEffect(() => {
    if (!activa) return undefined
    const revisar = () => cargarSolicitudes().catch(() => {})
    revisar()
    cargarSesiones().catch(() => setSesiones([]))
    obtenerPerfil(usuario.id)
      .then(setPerfil)
      .catch(() => {})
    const revision = setInterval(revisar, MILISEGUNDOS_ENTRE_REVISIONES)
    return () => clearInterval(revision)
  }, [activa, cargarSolicitudes, cargarSesiones, usuario.id])

  // El tiempo lo calcula el servidor; aca solo se descuenta entre una revision y otra.
  useEffect(() => {
    const reloj = setInterval(() => setSegundosPasados((s) => s + 1), 1000)
    return () => clearInterval(reloj)
  }, [])

  async function responder(solicitud, accion) {
    setMensaje(null)
    setOcupada(solicitud.id)
    try {
      await responderSolicitud(token, solicitud.id, accion)
      setMensaje({ tipo: 'exito', texto: MENSAJES[accion] })
      await Promise.all([cargarSolicitudes(), actualizar()])
    } catch (e) {
      setMensaje({ tipo: 'error', texto: e.message })
    } finally {
      setOcupada(null)
    }
  }

  const bajada =
    recibidas.length > 0
      ? `${plural(recibidas.length, 'solicitud espera', 'solicitudes esperan')} tu respuesta · los tokens gratuitos se renuevan cada lunes`
      : 'Los tokens gratuitos se renuevan cada lunes.'
  const esperando = [
    ...recibidas.map((solicitud) => ({ solicitud, rol: 'tutor' })),
    ...enviadas.map((solicitud) => ({ solicitud, rol: 'aprendiz' })),
  ]

  return (
    <section className="grid items-start gap-5 lg:grid-cols-[1fr_300px]">
      <div>
        <h1 className="text-[31px] leading-tight">Hola {primerNombre}, ¿qué duda resolvemos hoy?</h1>
        <p className="mt-1 mb-5 text-sm text-tinta/65">{bajada}</p>

        {!activa && <Aviso tipo="info">Confirma tu correo para ver tu saldo y empezar a usar Cachai.</Aviso>}

        {saldo && (
          <>
            <div className="flex flex-col gap-3.5 sm:flex-row">
              <TarjetaGratis saldo={saldo} />
              <TarjetaPagados saldo={saldo} />
            </div>
            {saldo.retenidos > 0 && (
              <Aviso tipo="neutro" className="mt-4">
                Tienes {plural(saldo.retenidos, 'token retenido', 'tokens retenidos')} en tus solicitudes. Retenido no
                es gastado: vuelven si la solicitud se rechaza, vence o la cancelas.
              </Aviso>
            )}
          </>
        )}

        {activa && (
          <>
            <div className="mt-7 mb-3 flex items-baseline">
              <h2 className="mr-auto text-[17px]">Te están esperando</h2>
              <BotonEnlace to="/solicitudes" variante="claro" tamano="chico">
                Ver solicitudes
              </BotonEnlace>
            </div>
            {mensaje && (
              <Aviso tipo={mensaje.tipo} className="mb-3">
                {mensaje.texto}
              </Aviso>
            )}
            {esperando.length === 0 ? (
              <Tarjeta className="flex flex-wrap items-center gap-3 p-5">
                <p className="mr-auto text-sm text-tinta/65">Nadie te está esperando ahora. ¿Tienes una duda?</p>
                <BotonEnlace to="/buscar" tamano="chico">
                  Buscar ayuda
                </BotonEnlace>
              </Tarjeta>
            ) : (
              <div className="grid gap-3">
                {esperando.map(({ solicitud, rol }) => (
                  <FilaEspera
                    key={solicitud.id}
                    solicitud={solicitud}
                    rol={rol}
                    segundosPasados={segundosPasados}
                    alResponder={responder}
                    ocupada={ocupada === solicitud.id}
                  />
                ))}
              </div>
            )}

            <div className="mt-7 mb-3 flex items-baseline">
              <h2 className="mr-auto text-[17px]">Lo último que hiciste</h2>
              <BotonEnlace to="/sesiones" variante="claro" tamano="chico">
                Ver sesiones
              </BotonEnlace>
            </div>
            {sesiones && <UltimasSesiones sesiones={sesiones} usuarioId={usuario.id} />}
          </>
        )}
      </div>

      <div className="flex flex-col gap-3.5">
        <TarjetaVideo />
        {perfil && <TarjetaReputacion perfil={perfil} />}
        <Tarjeta variante="oceano">
          <h2 className="mb-1.5 text-[15px] text-white">Enseña lo que sabes</h2>
          <p className="mb-3.5 text-[12.5px] opacity-90">
            Publica una habilidad con tu precio y empieza a recibir tokens.
          </p>
          <BotonEnlace to="/mi-cuenta" variante="invertido" tamano="chico">
            Publicar habilidad
          </BotonEnlace>
        </Tarjeta>
        <Tarjeta variante="gris" className="text-xs leading-relaxed text-tinta/65">
          Todas las sesiones se graban y la grabación se borra a las 24 horas.
        </Tarjeta>
      </div>
    </section>
  )
}
