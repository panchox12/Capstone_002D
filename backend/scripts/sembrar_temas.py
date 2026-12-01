"""Carga el catalogo inicial de temas.

Se puede ejecutar varias veces: los temas que ya existen no se duplican.
Las descripciones le dan contexto al buscador semantico; si se cambian,
hay que volver a correr scripts.calcular_embeddings.
"""

from sqlalchemy import func, select

from app.db.sesion import SesionLocal
from app.modelos.tema import Tema
from app.servicios.temas import obtener_o_crear

CATALOGO = {
    "Ciencias exactas": {
        "Matemáticas": ["Álgebra", "Cálculo", "Geometría", "Estadística", "Trigonometría"],
        "Física": ["Mecánica", "Electricidad y magnetismo"],
    },
    "Ciencias naturales": {
        "Química": ["Química general", "Química orgánica"],
        "Biología": ["Biología celular", "Anatomía humana"],
    },
    "Oficios": {
        "Electricidad": ["Instalaciones eléctricas domiciliarias"],
        "Construcción": ["Albañilería", "Gasfitería", "Pintura de interiores"],
        "Mecánica automotriz": ["Mantención del auto"],
    },
    "Lenguaje": {
        "Lengua castellana": ["Redacción", "Ortografía"],
        "Idiomas": ["Inglés", "Francés", "Portugués"],
    },
    "Humanidades": {
        "Historia": ["Historia de Chile", "Historia universal"],
        "Filosofía": ["Ética y argumentación"],
    },
    "Tecnología": {
        "Programación": ["Python", "Desarrollo web", "JavaScript", "Bases de datos"],
        "Computación": ["Excel", "Soporte de computadores", "Word y presentaciones", "Celulares"],
    },
    "Hogar y vida diaria": {
        "Cocina": ["Recetas de cocina", "Repostería"],
        "Finanzas personales": ["Presupuesto familiar"],
        "Jardinería": ["Plantas y huerto"],
    },
    "Arte y música": {
        "Música": ["Guitarra", "Teoría musical"],
        "Diseño": ["Dibujo", "Edición de fotos"],
    },
    "Cultura popular": {
        "Cine y series": ["Explicación de películas"],
        "Anime": ["Dudas de anime"],
        "Videojuegos": ["Guías de videojuegos"],
    },
}

DESCRIPCIONES = {
    "Álgebra": "Ecuaciones, incógnitas, factorización, polinomios y fracciones algebraicas.",
    "Cálculo": "Límites, derivadas, integrales y sus aplicaciones.",
    "Geometría": "Áreas, perímetros, volúmenes, ángulos y figuras planas y sólidas.",
    "Mecánica": "Movimiento, velocidad, aceleración, fuerzas y energía.",
    "Electricidad y magnetismo": "Circuitos, corriente, voltaje, imanes y campos magnéticos.",
    "Instalaciones eléctricas domiciliarias": "Interruptores, tableros, cables, circuitos de la casa y cortes de luz.",
    "Albañilería": "Muros, ladrillos, cemento, estucos y arreglos de construcción.",
    "Gasfitería": "Cañerías, filtraciones, desagües, calefont y artefactos del baño y la cocina.",
    "Redacción": "Informes, ensayos, currículum y textos claros y ordenados.",
    "Ortografía": "Acentuación, puntuación, uso de letras y reglas de escritura.",
    "Inglés": "Conversación, gramática, vocabulario y pruebas de inglés.",
    "Python": "Programas en Python, mensajes de error, listas, funciones y librerías.",
    "Desarrollo web": "Sitios con HTML, CSS y JavaScript, diseño adaptable y publicación.",
    "Excel": "Fórmulas, gráficos, filtros y planillas de cálculo.",
    "Soporte de computadores": "Virus, instalación de programas, Windows, respaldos y equipos que fallan.",
    "Explicación de películas": "Tramas, finales y detalles de películas y series.",
    "Dudas de anime": "Personajes, sagas, temporadas y recomendaciones de anime.",
    "Estadística": "Promedios, porcentajes, probabilidades, gráficos y tablas de datos.",
    "Trigonometría": "Seno, coseno, tangente, triángulos y ángulos.",
    "Química general": "Átomos, tabla periódica, enlaces, mezclas y reacciones químicas.",
    "Química orgánica": "Compuestos del carbono, grupos funcionales y nomenclatura.",
    "Biología celular": "Células, ADN, mitosis, organelos y genética básica.",
    "Anatomía humana": "Huesos, músculos, órganos y sistemas del cuerpo humano.",
    "Pintura de interiores": "Pintar muros y cielos, humedad, preparación de superficies y colores.",
    "Mantención del auto": "Aceite, neumáticos, batería, frenos, ruidos y luces del tablero.",
    "Francés": "Gramática, pronunciación, vocabulario y conversación en francés.",
    "Portugués": "Gramática, pronunciación, vocabulario y conversación en portugués.",
    "Historia de Chile": "Independencia, república, siglo XX y procesos de la historia de Chile.",
    "Historia universal": "Antigüedad, Edad Media, revoluciones y guerras mundiales.",
    "Ética y argumentación": "Debates, dilemas morales, argumentos y ensayos filosóficos.",
    "JavaScript": "Programas en JavaScript, eventos, funciones, errores en la consola y React.",
    "Bases de datos": "Tablas, consultas SQL, relaciones y diseño de bases de datos.",
    "Word y presentaciones": "Documentos en Word, formato, índices y presentaciones en PowerPoint.",
    "Celulares": "Configurar el teléfono, aplicaciones, WhatsApp, respaldos y almacenamiento lleno.",
    "Recetas de cocina": "Recetas, tiempos de cocción, cortes, aliños y comida casera.",
    "Repostería": "Queques, tortas, masas, galletas y postres.",
    "Presupuesto familiar": "Ordenar gastos, ahorro, deudas, créditos y cuentas de la casa.",
    "Plantas y huerto": "Riego, plagas, almácigos, poda y cuidado de plantas.",
    "Guitarra": "Acordes, rasgueos, afinación y canciones para empezar.",
    "Teoría musical": "Notas, escalas, ritmo, lectura de partituras y armonía.",
    "Dibujo": "Proporciones, sombras, perspectiva y técnicas de dibujo.",
    "Edición de fotos": "Recortes, luz, color y retoques con programas o aplicaciones.",
    "Guías de videojuegos": "Niveles difíciles, estrategias, configuraciones y recomendaciones de juegos.",
}


def sembrar() -> None:
    db = SesionLocal()
    try:
        antes = db.scalar(select(func.count()).select_from(Tema))
        for raiz, grupos in CATALOGO.items():
            tema_raiz = obtener_o_crear(db, raiz)
            for grupo, hojas in grupos.items():
                tema_grupo = obtener_o_crear(db, grupo, tema_raiz.id)
                for hoja in hojas:
                    tema = obtener_o_crear(db, hoja, tema_grupo.id)
                    # Tambien completa la descripcion de los temas que ya existian.
                    tema.descripcion = DESCRIPCIONES.get(hoja, tema.descripcion)
        db.commit()
        despues = db.scalar(select(func.count()).select_from(Tema))
        print(f"Temas creados: {despues - antes}")
    finally:
        db.close()


if __name__ == "__main__":
    sembrar()