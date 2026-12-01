"""Pruebas de las cuentas de ejemplo y del catalogo ampliado."""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modelos.habilidad import HabilidadOfrecida
from app.modelos.perfil import PerfilPublico
from app.modelos.usuario import EstadoCuenta, Usuario
from app.servicios import temas as servicio_temas
from app.servicios import tokens, verificacion
from scripts import sembrar_demo, sembrar_temas

PERSONA = (
    "Camila Vergara",
    "camila-calculo",
    "Estudiante de ingenieria.",
    [("Calculo", 3), ("Algebra", 2), ("Tema que no existe", 1)],
    "4.80",
    14,
    21,
)


def _temas(db: Session) -> dict:
    raiz = servicio_temas.crear(db, "Ciencias exactas")
    grupo = servicio_temas.crear(db, "Matematicas", raiz.id)
    servicio_temas.crear(db, "Calculo", grupo.id)
    servicio_temas.crear(db, "Algebra", grupo.id)
    return sembrar_demo.temas_por_nombre(db)


def test_crea_la_cuenta_activa_con_perfil_y_habilidades(db_prueba: Session, parametros_iniciales) -> None:
    publicadas = sembrar_demo.crear_persona(db_prueba, PERSONA, "hash", _temas(db_prueba))

    usuario = db_prueba.execute(
        select(Usuario).where(Usuario.correo == "camila-calculo@demo.cachai.cl")
    ).scalar_one()
    perfil = db_prueba.get(PerfilPublico, usuario.id)
    assert publicadas == 2
    assert usuario.estado_cuenta == EstadoCuenta.ACTIVA
    assert perfil.enlace_personalizado == "camila-calculo"
    assert perfil.total_evaluaciones == 14
    assert verificacion.esta_verificado(db_prueba, usuario.id)
    assert tokens.calcular_saldo(db_prueba, usuario.id) > 0


def test_correr_dos_veces_no_duplica_nada(db_prueba: Session, parametros_iniciales) -> None:
    temas = _temas(db_prueba)
    sembrar_demo.crear_persona(db_prueba, PERSONA, "hash", temas)

    segunda = sembrar_demo.crear_persona(db_prueba, PERSONA, "hash", temas)

    cuentas = db_prueba.scalar(select(func.count()).select_from(Usuario).where(Usuario.correo.like("%@demo.cachai.cl")))
    habilidades = db_prueba.scalar(select(func.count()).select_from(HabilidadOfrecida))
    assert segunda == 0
    assert cuentas == 1
    assert habilidades == 2


def test_cada_habilidad_de_ejemplo_tiene_su_tema_en_el_catalogo() -> None:
    hojas = {hoja for grupos in sembrar_temas.CATALOGO.values() for lista in grupos.values() for hoja in lista}

    faltan = {tema for persona in sembrar_demo.PERSONAS for tema, _ in persona[3]} - hojas

    assert faltan == set()


def test_cada_tema_del_catalogo_tiene_descripcion() -> None:
    hojas = {hoja for grupos in sembrar_temas.CATALOGO.values() for lista in grupos.values() for hoja in lista}

    assert hojas - set(sembrar_temas.DESCRIPCIONES) == set()
