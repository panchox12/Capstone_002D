import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { buscarEspecialistas } from '../api/busqueda'
import { enviarSolicitud } from '../api/solicitudes'
import { FormularioSolicitud } from '../componentes/FormularioSolicitud'
import { useSaldo } from '../saldo/useSaldo'
import { useSesion } from '../sesion/useSesion'
import { Avatar } from '../componentes/ui/Avatar'
import { Aviso } from '../componentes/ui/Aviso'
import { Boton } from '../componentes/ui/Boton'
import { claseCampo, claseEtiqueta } from '../componentes/ui/clases'
import { Ficha } from '../componentes/ui/Ficha'
import { Tarjeta } from '../componentes/ui/Tarjeta'
import { TituloPagina } from '../componentes/ui/TituloPagina'
import { plural } from '../utilidades/formato'

// Dudas de ejemplo para quien no sabe como empezar. Cubren temas distintos del catalogo.
const SUGERENCIAS = [
  'Se me corta la luz cuando prendo el hervidor',
  'No entiendo cómo factorizar por agrupación',
  'Me gotea la llave del lavamanos',
  'Mi Python dice que la lista está fuera de rango',
  'Cómo hago un gráfico en Excel con dos columnas',
  'No entendí el final de una película',
  'Necesito ordenar las ideas de un informe',
  'Cómo se calcula el área de un círculo',
  'Quiero practicar inglés para una entrevista',
  'El computador se pone lento al prender',
]

function Sugerencias({ titulo, alElegir }) {
  return (
    <div className="mt-6">
      <p className="mb-2.5 text-sm font-semibold">{titulo}</p>
      <ul className="flex flex-wrap gap-2">
        {SUGERENCIAS.map((texto) => (
          <li key={texto}>
            <button
              type="button"
              onClick={() => alElegir(texto)}
              className="rounded-full border border-bruma bg-white px-3.5 py-1.5 text-[12.5px] text-tinta hover:border-oceano hover:text-oceano"
            >
              {texto}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
 
// Igual al minimo que acepta GET /buscar.
const LARGO_MINIMO = 3

function Reputacion({ resultado }) {
  if (resultado.reputacion_promedio === null) {
    return <span className="text-xs text-tinta/65">Usuario nuevo</span>
  }
  return (
    <span className="text-xs text-tinta/65">
      ★ {resultado.reputacion_promedio.toFixed(1).replace('.', ',')} ({resultado.total_evaluaciones})
    </span>
  )
}
 
function TarjetaResultado({ resultado, duda, alEnviar }) {
  const [abierta, setAbierta] = useState(false)
 
  return (
    <Tarjeta como="article" className="p-5">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar nombre={resultado.tutor_nombre} />
        <div className="mr-auto">
          <h2 className="text-[15px]">
            <Link to={`/u/${resultado.tutor_id}`} className="hover:text-oceano-oscuro hover:underline">
              {resultado.tutor_nombre}
            </Link>
          </h2>
          <Reputacion resultado={resultado} />
        </div>
        <Ficha variante={resultado.en_linea ? 'celeste' : 'gris'}>
          {resultado.en_linea ? 'En línea' : 'Desconectado'}
        </Ficha>
      </div>
      <p className="mt-3 text-sm font-semibold">{resultado.tema_nombre}</p>
      <p className="text-xs text-tinta/65">{resultado.ruta}</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <p className="mr-auto text-sm">
          <span className="font-extrabold">{plural(resultado.precio_por_bloque, 'token', 'tokens')}</span> por bloque de
          15 minutos
        </p>
        {!abierta && (
          <Boton tamano="chico" onClick={() => setAbierta(true)} aria-label={`Pedir ayuda a ${resultado.tutor_nombre}`}>
            Pedir ayuda
          </Boton>
        )}
      </div>
      {abierta && (
        <FormularioSolicitud
          tutorNombre={resultado.tutor_nombre}
          enLinea={resultado.en_linea}
          precio={resultado.precio_por_bloque}
          dudaInicial={duda}
          alEnviar={(mensaje) => alEnviar(resultado, mensaje)}
        />
      )}
    </Tarjeta>
  )
}
 
function Buscador({ tema }) {
  const { token } = useSesion()
  const { actualizar } = useSaldo()
  const navegar = useNavigate()
  const [duda, setDuda] = useState(tema)
  const [soloEnLinea, setSoloEnLinea] = useState(false)
  const [resultados, setResultados] = useState(null)
  const [buscada, setBuscada] = useState('')
  const [cargando, setCargando] = useState(Boolean(tema))
  const [error, setError] = useState(null)
 
  // Desde un tema del catalogo se busca de inmediato. El nombre del tema no se copia
  // al mensaje para el tutor, porque no es la duda de la persona.
  useEffect(() => {
    if (!tema) return undefined
    let vigente = true
    buscarEspecialistas(token, { duda: tema })
      .then((respuesta) => {
        if (vigente) setResultados(respuesta.resultados)
      })
      .catch((e) => {
        if (vigente) setError(e.message)
      })
      .finally(() => {
        if (vigente) setCargando(false)
      })
    return () => {
      vigente = false
    }
  }, [tema, token])

  async function ejecutar(texto) {
    setError(null)
    setCargando(true)
    try {
      const respuesta = await buscarEspecialistas(token, { duda: texto, soloEnLinea })
      setResultados(respuesta.resultados)
      setBuscada(texto)
    } catch (e) {
      setError(e.message)
    } finally {
      setCargando(false)
    }
  }

  function buscar(evento) {
    evento.preventDefault()
    ejecutar(duda.trim())
  }

  // Una sugerencia se escribe en el campo y se busca de inmediato
  function elegirSugerencia(texto) {
    setDuda(texto)
    ejecutar(texto)
  }
 
  async function pedirAyuda(resultado, mensaje) {
    const solicitud = await enviarSolicitud(token, resultado.habilidad_id, mensaje)
    actualizar()
    const aviso =
      solicitud.modalidad === 'en_vivo'
        ? `Le enviaste tu duda a ${resultado.tutor_nombre}. Tiene 5 minutos para responder.`
        : `Le enviaste tu duda a ${resultado.tutor_nombre}. Te avisamos cuando responda.`
    navegar('/solicitudes', { state: { aviso } })
  }
 
  return (
    <section className="max-w-3xl">
      <TituloPagina
        titulo="¿Qué duda tienes?"
        bajada="Escríbela con tus palabras, como se la contarías a un amigo. No necesitas saber cómo se llama el tema."
      />
 
      <form onSubmit={buscar} className="grid gap-3">
        <label className={claseEtiqueta}>
          Tu duda
          <input
            value={duda}
            onChange={(e) => setDuda(e.target.value)}
            placeholder="Por ejemplo: se me corta la luz cuando prendo el hervidor"
            maxLength={200}
            className={claseCampo}
          />
        </label>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={soloEnLinea}
              onChange={(e) => setSoloEnLinea(e.target.checked)}
              className="size-4 accent-oceano"
            />
            Solo personas en línea
          </label>
          <Boton type="submit" disabled={cargando || duda.trim().length < LARGO_MINIMO} className="ml-auto">
            {cargando ? 'Buscando…' : 'Buscar'}
          </Boton>
        </div>
      </form>
 
      {error && (
        <Aviso tipo="error" className="mt-4">
          {error}
        </Aviso>
      )}
 
      {resultados === null && !cargando && <Sugerencias titulo="¿No sabes cómo empezar? Prueba con una de estas:" alElegir={elegirSugerencia} />}

      {resultados && resultados.length === 0 && (
        <>
          <Aviso tipo="neutro" className="mt-6">
            No encontramos a nadie para esa duda. Prueba contándola de otra forma.
          </Aviso>
          <Sugerencias titulo="O mira lo que otras personas preguntan:" alElegir={elegirSugerencia} />
        </>
      )}
 
      {resultados && resultados.length > 0 && (
        <div className="mt-6 grid gap-3.5">
          {resultados.map((resultado) => (
            <TarjetaResultado
              key={resultado.habilidad_id}
              resultado={resultado}
              duda={buscada}
              alEnviar={pedirAyuda}
            />
          ))}
        </div>
      )}
    </section>
  )
}

// Con /buscar?tema=Álgebra llega buscando ese tema. La clave reinicia la pagina si el tema cambia.
export function Buscar() {
  const [parametros] = useSearchParams()
  const tema = parametros.get('tema')?.trim().slice(0, 200) ?? ''
  return <Buscador key={tema} tema={tema.length >= LARGO_MINIMO ? tema : ''} />
}
