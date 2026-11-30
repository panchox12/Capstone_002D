import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { respuestaJson, simularApi, USUARIO_ANA } from '../pruebas/apiFalsa'
import { SesionProvider } from '../sesion/SesionProvider'

function abrirEn(ruta) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SesionProvider>
        <App />
      </SesionProvider>
    </MemoryRouter>,
  )
}

function conSesion(rutas) {
  localStorage.setItem('cachai_token', 'token-de-ana')
  return simularApi({ 'GET /auth/yo': () => respuestaJson(USUARIO_ANA), ...rutas })
}

const ANA = { id: USUARIO_ANA.id, nombre_visible: 'Ana López' }
const IGNACIO = { id: 'u-ignacio', nombre_visible: 'Ignacio Pérez' }
const RODRIGO = { id: 'u-rodrigo', nombre_visible: 'Rodrigo Salas' }

function solicitud(cambios = {}) {
  return {
    id: 'sol-1',
    estado: 'pendiente',
    modalidad: 'en_vivo',
    mensaje: 'No entiendo cómo factorizar por agrupación',
    precio_bloque: 3,
    tema_nombre: 'Álgebra',
    aprendiz: IGNACIO,
    tutor: ANA,
    fecha_envio: '2026-11-20T12:00:00Z',
    fecha_limite_respuesta: '2026-11-20T12:05:00Z',
    fecha_resolucion: null,
    segundos_restantes: 221,
    ...cambios,
  }
}

function sesion(cambios = {}) {
  return {
    id: 'ses-1',
    estado: 'terminada',
    tema_nombre: 'Cálculo',
    precio_bloque: 3,
    bloques_cobrados: 2,
    aprendiz: ANA,
    tutor: RODRIGO,
    fecha_apertura_sala: '2026-11-19T15:00:00Z',
    ...cambios,
  }
}

const PERFIL_ANA = { usuario_id: ANA.id, reputacion_promedio: '4.70', total_evaluaciones: 11 }

describe('inicio con actividad', () => {
  it('muestra quién espera respuesta, lo último que hizo y cómo la ven', async () => {
    conSesion({
      'GET /solicitudes/recibidas': () => respuestaJson([solicitud(), solicitud({ id: 'sol-2', estado: 'rechazada' })]),
      'GET /solicitudes/enviadas': () =>
        respuestaJson([solicitud({ id: 'sol-3', aprendiz: ANA, tutor: RODRIGO, tema_nombre: 'Instalaciones' })]),
      'GET /sesiones': () =>
        respuestaJson([
          sesion(),
          sesion({ id: 'ses-2', aprendiz: IGNACIO, tutor: ANA, tema_nombre: 'Redacción', precio_bloque: 2, bloques_cobrados: 1 }),
          sesion({ id: 'ses-3', estado: 'cancelada', bloques_cobrados: 0 }),
        ]),
      [`GET /perfiles/${ANA.id}`]: () => respuestaJson(PERFIL_ANA),
    })

    abrirEn('/')

    const recibida = (await screen.findByText('Ignacio Pérez te pidió ayuda con Álgebra')).closest('article')
    expect(within(recibida).getByText('3:41')).toBeInTheDocument()
    expect(within(recibida).getByRole('button', { name: 'Aceptar · 3 tokens' })).toBeInTheDocument()
    expect(screen.getByText('Le escribiste a Rodrigo Salas')).toBeInTheDocument()
    expect(screen.getByText(/1 solicitud espera tu respuesta/)).toBeInTheDocument()

    expect(await screen.findByText('−6')).toBeInTheDocument()
    expect(screen.getByText('+2')).toBeInTheDocument()
    expect(screen.queryByText(/Cálculo · 0 bloques/)).not.toBeInTheDocument()

    expect(await screen.findByText('4,7')).toBeInTheDocument()
    expect(screen.getByText('· 11 valoraciones')).toBeInTheDocument()
  })

  it('aceptar desde el inicio responde la solicitud y la saca de la lista', async () => {
    let estado = 'pendiente'
    const api = conSesion({
      'GET /solicitudes/recibidas': () => respuestaJson([solicitud({ estado })]),
      'GET /solicitudes/enviadas': () => respuestaJson([]),
      'POST /solicitudes/sol-1/aceptar': () => {
        estado = 'aceptada'
        return respuestaJson(solicitud({ estado }))
      },
    })
    const usuario = userEvent.setup()
    abrirEn('/')

    await usuario.click(await screen.findByRole('button', { name: 'Aceptar · 3 tokens' }))

    expect(await screen.findByText(/La sala ya está abierta/)).toBeInTheDocument()
    expect(screen.queryByText('Ignacio Pérez te pidió ayuda con Álgebra')).not.toBeInTheDocument()
    expect(api).toHaveBeenCalledWith(expect.stringContaining('/solicitudes/sol-1/aceptar'), expect.anything())
  })

  it('sin actividad invita a buscar y explica dónde aparecerán las sesiones', async () => {
    conSesion({
      'GET /solicitudes/recibidas': () => respuestaJson([]),
      'GET /solicitudes/enviadas': () => respuestaJson([]),
      'GET /sesiones': () => respuestaJson([]),
      [`GET /perfiles/${ANA.id}`]: () => respuestaJson({ ...PERFIL_ANA, total_evaluaciones: 0 }),
    })

    abrirEn('/')

    expect(await screen.findByRole('link', { name: 'Buscar ayuda' })).toHaveAttribute('href', '/buscar')
    expect(await screen.findByText(/Todavía no tienes sesiones/)).toBeInTheDocument()
    expect(await screen.findByText(/Todavía no tienes valoraciones/)).toBeInTheDocument()
  })

  it('con pocas valoraciones no muestra el promedio, igual que el perfil público', async () => {
    conSesion({
      'GET /solicitudes/recibidas': () => respuestaJson([]),
      'GET /solicitudes/enviadas': () => respuestaJson([]),
      'GET /sesiones': () => respuestaJson([]),
      [`GET /perfiles/${ANA.id}`]: () => respuestaJson({ ...PERFIL_ANA, total_evaluaciones: 3 }),
    })

    abrirEn('/')

    expect(await screen.findByText(/Llevas 3 valoraciones/)).toBeInTheDocument()
    expect(screen.queryByText('4,7')).not.toBeInTheDocument()
  })
})

describe('sugerencias del buscador', () => {
  it('una sugerencia llena el campo y busca de inmediato', async () => {
    const api = conSesion({ 'GET /buscar': () => respuestaJson({ modo: 'semantico', resultados: [] }) })
    const usuario = userEvent.setup()
    abrirEn('/buscar')

    await usuario.click(await screen.findByRole('button', { name: 'Me gotea la llave del lavamanos' }))

    expect(screen.getByLabelText('Tu duda')).toHaveValue('Me gotea la llave del lavamanos')
    expect(await screen.findByText(/No encontramos a nadie/)).toBeInTheDocument()
    expect(api).toHaveBeenCalledWith(expect.stringContaining('q=Me+gotea+la+llave'), expect.anything())
  })
})
