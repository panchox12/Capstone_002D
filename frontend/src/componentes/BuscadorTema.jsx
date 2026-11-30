import { useId, useState } from 'react'
import { sinTildes } from '../utilidades/formato'
import { claseCampo, claseEtiqueta } from './ui/clases'

// Solo se publican temas del nivel 3. La ruta ayuda a distinguirlos y tambien se busca en ella.
function aplanar(catalogo) {
  return catalogo.flatMap((area) =>
    area.hijos.flatMap((materia) =>
      materia.hijos.map((tema) => ({
        id: tema.id,
        nombre: tema.nombre,
        ruta: `${area.nombre} · ${materia.nombre}`,
      })),
    ),
  )
}

// Todas las palabras tienen que aparecer. Primero van los temas que calzan por su nombre.
function filtrar(temas, texto) {
  const palabras = sinTildes(texto).split(/\s+/).filter(Boolean)
  const calza = (donde) => palabras.every((palabra) => sinTildes(donde).includes(palabra))
  const porNombre = temas.filter((tema) => calza(tema.nombre))
  const porRuta = temas.filter((tema) => !calza(tema.nombre) && calza(`${tema.nombre} ${tema.ruta}`))
  return [...porNombre, ...porRuta]
}

// Campo para elegir un tema escribiendo. Los temas ya ofrecidos se ven, pero no se pueden elegir.
export function BuscadorTema({ catalogo, ofrecidos, temaId, alElegir }) {
  const id = useId()
  const [texto, setTexto] = useState('')
  const [abierto, setAbierto] = useState(false)
  const [activa, setActiva] = useState(-1)

  const temas = aplanar(catalogo)
  const elegido = temas.find((tema) => tema.id === temaId)
  const opciones = filtrar(temas, elegido ? '' : texto)
  const idOpcion = (tema) => `${id}-tema-${tema.id}`

  function cerrar() {
    setAbierto(false)
    setActiva(-1)
  }

  function escribir(valor) {
    setTexto(valor)
    setAbierto(true)
    setActiva(-1)
    if (temaId !== null) alElegir(null)
  }

  function elegir(tema) {
    if (ofrecidos.has(tema.id)) return
    alElegir(tema.id)
    setTexto('')
    cerrar()
  }

  // Avanza a la siguiente opcion que se pueda elegir, dando la vuelta al llegar al final.
  function mover(paso) {
    const total = opciones.length
    let siguiente = activa === -1 && paso === -1 ? total : activa
    for (let intento = 0; intento < total; intento += 1) {
      siguiente = (siguiente + paso + total) % total
      if (!ofrecidos.has(opciones[siguiente].id)) {
        setActiva(siguiente)
        document.getElementById(idOpcion(opciones[siguiente]))?.scrollIntoView?.({ block: 'nearest' })
        return
      }
    }
  }

  function alTeclear(evento) {
    if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
      evento.preventDefault()
      if (abierto) mover(evento.key === 'ArrowDown' ? 1 : -1)
      else setAbierto(true)
    } else if (evento.key === 'Enter' && abierto) {
      evento.preventDefault()
      if (opciones[activa]) elegir(opciones[activa])
    } else if (evento.key === 'Escape') {
      cerrar()
    }
  }

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className={claseEtiqueta}>
        Tema
      </label>
      <div className="relative">
        <input
          id={id}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={abierto}
          aria-controls={`${id}-lista`}
          aria-activedescendant={abierto && opciones[activa] ? idOpcion(opciones[activa]) : undefined}
          autoComplete="off"
          placeholder="Busca un tema, por ejemplo: álgebra"
          value={elegido ? elegido.nombre : texto}
          onChange={(e) => escribir(e.target.value)}
          onFocus={() => setAbierto(true)}
          onClick={() => setAbierto(true)}
          onBlur={cerrar}
          onKeyDown={alTeclear}
          className={claseCampo}
        />
        {abierto && (
          <div
            className="absolute inset-x-0 z-10 mt-1 overflow-hidden rounded-2xl border border-bruma bg-white shadow-flotante"
            // Sin esto, tocar la lista quita el foco del campo y la cierra antes de elegir.
            onMouseDown={(e) => e.preventDefault()}
          >
            <ul
              id={`${id}-lista`}
              role="listbox"
              aria-label="Temas"
              className="max-h-64 overflow-y-auto p-1.5 empty:hidden"
            >
              {opciones.map((tema, indice) => {
                const ofrecido = ofrecidos.has(tema.id)
                return (
                  <li
                    key={tema.id}
                    id={idOpcion(tema)}
                    role="option"
                    aria-label={ofrecido ? `${tema.nombre}, ya lo ofreces` : tema.nombre}
                    aria-selected={tema.id === temaId}
                    aria-disabled={ofrecido}
                    onClick={() => elegir(tema)}
                    className={`rounded-xl px-3 py-2 ${
                      ofrecido ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-niebla'
                    } ${indice === activa ? 'bg-niebla' : ''}`}
                  >
                    <span className="block text-sm font-semibold">{tema.nombre}</span>
                    <span className="block text-xs text-tinta/65">
                      {tema.ruta}
                      {ofrecido && ' · Ya lo ofreces'}
                    </span>
                  </li>
                )
              })}
            </ul>
            {opciones.length === 0 && (
              <p role="status" className="px-4 py-3 text-sm text-tinta/65">
                No hay temas que coincidan con tu búsqueda.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
