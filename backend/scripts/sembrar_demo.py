"""Crea cuentas de ejemplo con perfil y habilidades publicadas.

Sirven para que el buscador, los perfiles y el inicio tengan contenido al
mostrar Cachai. Quedan con la identidad aprobada para poder aceptar
solicitudes; su verificacion no corresponde a ningun documento real.
Se puede ejecutar varias veces: las cuentas que ya existen no se duplican.
Requiere haber corrido antes scripts.sembrar_temas.

Uso, desde la carpeta backend:
    python -m scripts.sembrar_demo una-contrasena-para-las-cuentas

Todas las cuentas usan esa contrasena y su correo termina en @demo.cachai.cl,
para reconocerlas y borrarlas despues si hace falta.
"""

import hashlib
import sys
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.seguridad import hashear_contrasena
from app.db.sesion import SesionLocal
from app.modelos.habilidad import HabilidadOfrecida
from app.modelos.perfil import PerfilPublico
from app.modelos.tema import NIVEL_MAXIMO, Tema
from app.modelos.usuario import EstadoCuenta, Usuario
from app.modelos.verificacion import ResultadoVerificacion, VerificacionIdentidad
from app.servicios import entradas, habilidades, verificacion

DOMINIO = "demo.cachai.cl"
LARGO_MINIMO_CONTRASENA = 8

# nombre, alias, biografia, [(tema, precio por bloque)], reputacion, valoraciones, consultas
PERSONAS = [
    ("Camila Vergara", "camila-calculo", "Estudiante de ingeniería civil. Me gusta explicar con ejemplos de la vida diaria.",
     [("Cálculo", 3), ("Álgebra", 2), ("Trigonometría", 2)], "4.80", 14, 21),
    ("Matías Toro", "matias-cine", "Veo dos películas por semana y escribo reseñas en mi blog.",
     [("Explicación de películas", 1), ("Dudas de anime", 1), ("Guías de videojuegos", 1)], "4.60", 9, 15),
    ("Josefa Lira", "josefa-redacta", "Periodista. Te ayudo a ordenar ideas y a escribir claro.",
     [("Redacción", 2), ("Ortografía", 1), ("Word y presentaciones", 1)], "4.90", 22, 30),
    ("Rodrigo Salas", "rodrigo-electrico", "Electricista con licencia SEC y quince años de oficio.",
     [("Instalaciones eléctricas domiciliarias", 2), ("Mantención del auto", 2)], "4.70", 18, 27),
    ("Ignacio Pérez", "ignacio-dev", "Desarrollador web. Reviso tu código y te explico el error.",
     [("Python", 3), ("JavaScript", 3), ("Desarrollo web", 3), ("Bases de datos", 3)], "4.50", 11, 16),
    ("Valentina Rojas", "vale-quimica", "Profesora de química y biología en un liceo de Ñuñoa.",
     [("Química general", 2), ("Química orgánica", 3), ("Biología celular", 2)], "4.85", 16, 24),
    ("Tomás Fuentes", "tomas-gasfiter", "Maestro gasfíter. Si gotea, lo vemos por cámara.",
     [("Gasfitería", 2), ("Albañilería", 2), ("Pintura de interiores", 1)], "4.40", 7, 10),
    ("Fernanda Muñoz", "fer-english", "Viví cuatro años en Canadá. Practicamos conversación sin miedo.",
     [("Inglés", 2), ("Francés", 2)], "4.75", 13, 19),
    ("Benjamín Castro", "benja-excel", "Analista de datos. Planillas, fórmulas y gráficos sin enredos.",
     [("Excel", 2), ("Estadística", 2), ("Presupuesto familiar", 1)], "4.65", 10, 14),
    ("Daniela Soto", "dani-historia", "Profesora de historia. Me encantan las preguntas difíciles.",
     [("Historia de Chile", 1), ("Historia universal", 1), ("Ética y argumentación", 2)], "4.90", 8, 12),
    ("Sebastián Reyes", "seba-tecnico", "Técnico en computación. Arreglo lo que el resto da por perdido.",
     [("Soporte de computadores", 2), ("Celulares", 1)], "4.55", 12, 20),
    ("Antonia Díaz", "antonia-cocina", "Cocinera de casa y pastelera los fines de semana.",
     [("Recetas de cocina", 1), ("Repostería", 1), ("Plantas y huerto", 1)], "4.95", 19, 25),
    ("Martín Herrera", "martin-guitarra", "Músico y profesor de guitarra hace diez años.",
     [("Guitarra", 2), ("Teoría musical", 2)], "4.70", 6, 9),
    ("Catalina Navarro", "cata-dibuja", "Diseñadora gráfica. Dibujo a mano y edito fotos.",
     [("Dibujo", 2), ("Edición de fotos", 2)], "4.60", 5, 8),
    ("Diego Morales", "diego-fisica", "Estudiante de pedagogía en física y matemáticas.",
     [("Mecánica", 2), ("Electricidad y magnetismo", 2), ("Geometría", 1)], "4.50", 9, 13),
    ("Paula Espinoza", "paula-salud", "Estudiante de enfermería. Repasamos juntos para la prueba.",
     [("Anatomía humana", 2), ("Biología celular", 1), ("Portugués", 1)], "4.80", 7, 11),
]


def temas_por_nombre(db: Session) -> dict[str, Tema]:
    temas = db.execute(select(Tema).where(Tema.nivel == NIVEL_MAXIMO)).scalars().all()
    return {tema.nombre: tema for tema in temas}


# Crea la cuenta si no existe y publica las habilidades que le falten. Devuelve cuantas publico.
def crear_persona(db: Session, datos: tuple, contrasena_hash: str, temas: dict[str, Tema]) -> int:
    nombre, alias, biografia, ofertas, reputacion, valoraciones, consultas = datos
    correo = f"{alias}@{DOMINIO}"

    usuario = db.execute(select(Usuario).where(Usuario.correo == correo)).scalar_one_or_none()
    if usuario is None:
        ahora = datetime.now(timezone.utc)
        usuario = Usuario(
            correo=correo,
            contrasena_hash=contrasena_hash,
            nombre_visible=nombre,
            estado_cuenta=EstadoCuenta.ACTIVA,
            consentimiento_grabacion=True,
            fecha_consentimiento_grabacion=ahora,
        )
        db.add(usuario)
        db.flush()
        db.add(
            PerfilPublico(
                usuario_id=usuario.id,
                biografia=biografia,
                enlace_personalizado=alias,
                reputacion_promedio=Decimal(reputacion),
                total_evaluaciones=valoraciones,
                consultas_completadas=consultas,
            )
        )
        db.flush()
        # Igual que al confirmar el correo: la primera entrega de tokens gratuitos llega al tiro.
        entradas.entregar_semanal(db, usuario.id)

    # Sin identidad aprobada no podrian aceptar solicitudes. El hash sale del correo, no de un documento.
    if not verificacion.esta_verificado(db, usuario.id):
        db.add(
            VerificacionIdentidad(
                usuario_id=usuario.id,
                resultado=ResultadoVerificacion.APROBADO,
                nivel_confianza=Decimal("99.00"),
                hash_documento=hashlib.sha256(f"demo:{correo}".encode("utf-8")).hexdigest(),
            )
        )
        db.flush()

    publicadas = 0
    for nombre_tema, precio in ofertas:
        tema = temas.get(nombre_tema)
        if tema is None:
            print(f"  Falta el tema {nombre_tema}: corre primero scripts.sembrar_temas")
            continue
        ya_existe = db.execute(
            select(HabilidadOfrecida).where(
                HabilidadOfrecida.usuario_id == usuario.id, HabilidadOfrecida.tema_id == tema.id
            )
        ).scalar_one_or_none()
        if ya_existe is None:
            habilidades.publicar(db, usuario.id, tema.id, precio)
            publicadas += 1
    return publicadas


def sembrar(contrasena: str) -> None:
    db = SesionLocal()
    try:
        temas = temas_por_nombre(db)
        contrasena_hash = hashear_contrasena(contrasena)
        total = 0
        for datos in PERSONAS:
            total += crear_persona(db, datos, contrasena_hash, temas)
        db.commit()
        print(f"Cuentas de ejemplo: {len(PERSONAS)}. Habilidades publicadas ahora: {total}")
    finally:
        db.close()


if __name__ == "__main__":
    if len(sys.argv) != 2 or len(sys.argv[1]) < LARGO_MINIMO_CONTRASENA:
        print(__doc__)
        print(f"La contrasena debe tener al menos {LARGO_MINIMO_CONTRASENA} caracteres.")
        sys.exit(1)
    sembrar(sys.argv[1])
