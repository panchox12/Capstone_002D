import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { respuestaJson, simularApi, USUARIO_ANA } from '../pruebas/apiFalsa'
import { SesionProvider } from '../sesion/SesionProvider'

const CATALOGO = [
  {
    id: 1,
    nombre: 'Ciencias exactas',
    hijos: [{ id: 2, nombre: 'Matemáticas', hijos: [{ id: 3, nombre: 'Álgebra', hijos: [] }] }],
  },
]

const RESULTADO = {
  habilidad_id: 'hab-1',
  tema_id: 3,
  tema_nombre: 'Álgebra',
  ruta: 'Ciencias exactas > Matemáticas',
  puntaje: 0.6,
  precio_por_bloque: 3,
  tutor_id: '0b6f3c1e-0000-4000-8000-000000000002',
  tutor_nombre: 'Rodrigo Salas',
  reputacion_promedio: null,
  total_evaluaciones: 0,
  en_linea: true,
}

function api(rutas = {}) {
  return simularApi({
    'GET /temas': () => respuestaJson(CATALOGO),
    'GET /auth/yo': () => respuestaJson(USUARIO_ANA),
    'GET /buscar': () => respuestaJson({ modo: 'semantico', resultados: [RESULTADO] }),
    ...rutas,
  })
}

function abrirEn(ruta) {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <SesionProvider>
        <App />
      </SesionProvider>
    </MemoryRouter>,
  )
}

function busquedas(fetchFalso) {
  return fetchFalso.mock.calls
    .map(([url]) => new URL(url))
    .filter((url) => url.pathname === '/buscar')
    .map((url) => url.searchParams.get('q'))
}

describe('del catalogo al buscador', () => {
  it('tocar un tema abre el buscador con los resultados de ese tema', async () => {
    localStorage.setItem('cachai_token', 'token-de-ana')
    const fetchFalso = api()
    const usuario = userEvent.setup()
    abrirEn('/temas')

    await usuario.click(await screen.findByRole('link', { name: 'Álgebra' }))

    expect(await screen.findByRole('link', { name: 'Rodrigo Salas' })).toBeInTheDocument()
    expect(screen.getByLabelText('Tu duda')).toHaveValue('Álgebra')
    expect(busquedas(fetchFalso)).toEqual(['Álgebra'])

    // El nombre del tema no es la duda: el mensaje parte vacio
    await usuario.click(screen.getByRole('button', { name: 'Pedir ayuda a Rodrigo Salas' }))
    expect(screen.getByLabelText('Mensaje para Rodrigo Salas')).toHaveValue('')
  })

  it('sin sesion pide ingresar y despues sigue con el tema elegido', async () => {
    const fetchFalso = api({
      'POST /auth/login': () => respuestaJson({ access_token: 'token-de-ana', token_type: 'bearer' }),
    })
    const usuario = userEvent.setup()
    abrirEn('/temas')

    await usuario.click(await screen.findByRole('link', { name: 'Álgebra' }))
    await usuario.type(await screen.findByLabelText('Correo'), 'ana@duoc.cl')
    await usuario.type(screen.getByLabelText('Contraseña'), 'clave12345')
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }))

    expect(await screen.findByRole('link', { name: 'Rodrigo Salas' })).toBeInTheDocument()
    expect(busquedas(fetchFalso)).toEqual(['Álgebra'])
  })

  it('el buscador sin tema no busca solo', async () => {
    localStorage.setItem('cachai_token', 'token-de-ana')
    const fetchFalso = api()
    abrirEn('/buscar')

    expect(await screen.findByLabelText('Tu duda')).toHaveValue('')
    expect(busquedas(fetchFalso)).toEqual([])
  })

  it('si la busqueda del tema falla lo dice', async () => {
    localStorage.setItem('cachai_token', 'token-de-ana')
    api({ 'GET /buscar': () => respuestaJson({ detail: 'Buscador no disponible' }, 503) })
    abrirEn('/buscar?tema=Álgebra')

    expect(await screen.findByText('Buscador no disponible')).toBeInTheDocument()
  })
})
