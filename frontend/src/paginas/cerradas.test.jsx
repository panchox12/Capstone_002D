import { render, screen, within } from '@testing-library/react'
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
const RODRIGO = { id: 'tutor-1', nombre_visible: 'Rodrigo Salas' }
const HACE_UNA_HORA = new Date(Date.now() - 60 * 60 * 1000).toISOString()
const HACE_CINCO_MINUTOS = new Date(Date.now() - 5 * 60 * 1000).toISOString()

function solicitud(cambios = {}) {
  return {
    id: 'sol-1',
    estado: 'pendiente',
    modalidad: 'en_vivo',
    mensaje: 'Se me corta la luz',
    precio_bloque: 3,
    tema_nombre: 'Instalaciones eléctricas domiciliarias',
    aprendiz: RODRIGO,
    tutor: ANA,
    fecha_envio: '2026-11-20T12:00:00Z',
    fecha_limite_respuesta: '2026-11-20T12:05:00Z',
    fecha_resolucion: null,
    segundos_restantes: 290,
    ...cambios,
  }
}

function sesion(cambios = {}) {
  return {
    id: 'ses-1',
    estado: 'en_curso',
    tema_nombre: 'Álgebra',
    precio_bloque: 3,
    aprendiz: ANA,
    tutor: RODRIGO,
    fecha_apertura_sala: '2026-11-20T12:00:00Z',
    bloques_cobrados: 1,
    ...cambios,
  }
}

describe('solicitudes cerradas', () => {
  it('las pendientes y las recién aceptadas quedan arriba y el resto pasa a cerradas', async () => {
    conSesion({
      'GET /solicitudes/recibidas': () =>
        respuestaJson([
          solicitud(),
          solicitud({ id: 'sol-2', estado: 'aceptada', tema_nombre: 'Álgebra', fecha_resolucion: HACE_CINCO_MINUTOS }),
          solicitud({ id: 'sol-3', estado: 'rechazada', tema_nombre: 'Gasfitería', fecha_resolucion: HACE_UNA_HORA }),
          solicitud({ id: 'sol-4', estado: 'aceptada', tema_nombre: 'Cálculo', fecha_resolucion: HACE_UNA_HORA }),
        ]),
      'GET /solicitudes/enviadas': () =>
        respuestaJson([solicitud({ id: 'sol-5', estado: 'vencida', aprendiz: ANA, tutor: RODRIGO })]),
    })

    abrirEn('/solicitudes')

    const cerradasRecibidas = (await screen.findByText('Recibidas cerradas (2)')).closest('details')
    expect(within(cerradasRecibidas).getByText(/Gasfitería/)).toBeInTheDocument()
    expect(within(cerradasRecibidas).getByText(/Cálculo/)).toBeInTheDocument()
    expect(within(cerradasRecibidas).queryByText(/Álgebra/)).not.toBeInTheDocument()
    expect(cerradasRecibidas).not.toHaveAttribute('open')

    expect(screen.getByText('Enviadas cerradas (1)')).toBeInTheDocument()
    expect(screen.getByText('No tienes solicitudes esperando respuesta.')).toBeInTheDocument()
  })

  it('una aceptada pasa a cerradas apenas termina su sesión y muestra cómo terminó', async () => {
    const enviada = (cambios) =>
      solicitud({ estado: 'aceptada', aprendiz: ANA, tutor: RODRIGO, fecha_resolucion: HACE_CINCO_MINUTOS, ...cambios })
    conSesion({
      'GET /solicitudes/recibidas': () => respuestaJson([]),
      'GET /solicitudes/enviadas': () =>
        respuestaJson([
          enviada({ id: 'sol-1', tema_nombre: 'Álgebra', sesion_id: 'ses-1', sesion_estado: 'en_curso' }),
          enviada({ id: 'sol-2', tema_nombre: 'Cálculo', sesion_id: 'ses-2', sesion_estado: 'terminada' }),
          enviada({ id: 'sol-3', tema_nombre: 'Redacción', sesion_id: 'ses-3', sesion_estado: 'cancelada' }),
        ]),
    })

    abrirEn('/solicitudes')

    const abierta = (await screen.findByText(/Álgebra/)).closest('article')
    expect(within(abierta).getByText('Aceptada')).toBeInTheDocument()
    expect(within(abierta).getByRole('link', { name: 'Ir a la sala' })).toHaveAttribute('href', '/sesiones/ses-1')

    const cerradas = screen.getByText('Enviadas cerradas (2)').closest('details')
    const terminada = within(cerradas).getByText(/Cálculo/).closest('article')
    expect(within(terminada).getByText('Terminada')).toBeInTheDocument()
    expect(within(terminada).queryByRole('link', { name: 'Ir a la sala' })).not.toBeInTheDocument()
    const cancelada = within(cerradas).getByText(/Redacción/).closest('article')
    expect(within(cancelada).getByText('Cancelada')).toBeInTheDocument()
    expect(within(cancelada).queryByRole('link', { name: 'Ir a la sala' })).not.toBeInTheDocument()
  })
})

describe('sesiones cerradas', () => {
  it('las abiertas quedan arriba y las terminadas o canceladas pasan a cerradas', async () => {
    conSesion({
      'GET /sesiones': () =>
        respuestaJson([
          sesion(),
          sesion({ id: 'ses-2', estado: 'terminada', tema_nombre: 'Cálculo' }),
          sesion({ id: 'ses-3', estado: 'cancelada', tema_nombre: 'Redacción', bloques_cobrados: 0 }),
        ]),
    })

    abrirEn('/sesiones')

    const cerradas = (await screen.findByText('Sesiones cerradas (2)')).closest('details')
    expect(within(cerradas).getByText(/Cálculo/)).toBeInTheDocument()
    expect(within(cerradas).getByText(/Redacción/)).toBeInTheDocument()
    expect(within(cerradas).queryByText(/Álgebra/)).not.toBeInTheDocument()
    expect(screen.getByText(/Álgebra · con Rodrigo Salas/)).toBeInTheDocument()
  })

  it('sin sesiones abiertas lo dice y deja el historial en cerradas', async () => {
    conSesion({ 'GET /sesiones': () => respuestaJson([sesion({ estado: 'terminada' })]) })

    abrirEn('/sesiones')

    expect(await screen.findByText('No tienes sesiones abiertas ahora.')).toBeInTheDocument()
    expect(screen.getByText('Sesiones cerradas (1)')).toBeInTheDocument()
  })
})
