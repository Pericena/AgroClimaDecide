# AgroClima · Resumen para todo público

Para productores, técnicos, jurado no técnico y cualquier persona que quiera entender el proyecto sin términos de computación.

---

## En una frase

**AgroClima le dice a un productor o técnico de soja de Santa Cruz, en palabras simples y con un semáforo, si hoy conviene sembrar, aplicar o cosechar, y por qué.**

## El problema

Santa Cruz es el motor agrícola de Bolivia: soya, maíz, sorgo, trigo, girasol y caña. Pero el clima manda. En los últimos años hubo una sequía histórica, semanas secas seguidas de inundaciones y una cosecha récord.

Los números del sector lo muestran:
- La producción agrícola del departamento bajó de unos **17,3 millones de toneladas (2023)** a **14,4 millones (2024)**: una caída del **17 %**.
- En la campaña de verano 2023-2024, el rendimiento de la soya cayó **36,5 %**.
- En julio de 2024 se reportaron más de **135.000 hectáreas** afectadas por la sequía en San Julián, Cuatro Cañadas y Pailón.

Muchas decisiones (cuándo sembrar, cuándo aplicar un producto, cuándo cosechar) se toman con poca anticipación y con información del clima dispersa. Cuando el clima se aleja de lo planificado, se pierde producción y quienes acopian y procesan no saben cuánta materia prima llegará ni cuándo.

> Importante: estas cifras muestran que hubo pérdidas por el clima. **Todavía debemos confirmar, hablando con productores y técnicos, que la falta de información sea una de las causas.** Por eso esa validación es el siguiente paso.

## La solución

Una aplicación para el celular que:
1. Toma el clima real de la zona del lote.
2. Calcula en qué etapa está el cultivo según la fecha de siembra.
3. Muestra un **semáforo**:
   - 🟢 Favorable
   - 🟡 Atención
   - 🔴 Riesgo alto
4. Explica el motivo con números, por ejemplo: *"Lluvia inminente: conviene posponer la aplicación. Se prevén 17 mm hoy y mañana."*

## ¿Para quién es?

| Quién | Qué obtiene |
|---|---|
| **Productor** | El estado de sus lotes y qué decidir hoy. |
| **Técnico o asesor** (cooperativa, gremio, municipio) | Un panel con todos los lotes de sus productores ordenados por riesgo. |
| **Acopio y agroindustria** | Qué zonas soyeras podrían tener problemas de lluvia en los próximos días. |

## ¿De dónde salen los datos?

Todo lo que muestra la app viene de fuentes abiertas. Nada es inventado:

| Lo que ves | De dónde sale |
|---|---|
| Lluvia y temperatura de los últimos días | **NASA** (programa POWER), a partir de satélites y modelos. |
| Humedad del suelo | **NASA** (estimación, no un sensor en tu lote). |
| Pronóstico de los próximos 7 días | **Open-Meteo**, un servicio meteorológico abierto. |
| Focos de calor y mapa de Santa Cruz | **NASA** (detección de incendios) y **MapBiomas** (mapa de uso de la tierra). |
| Cifras de pérdidas 2023-2024 | **Cámara Agropecuaria del Oriente (CAO)** y reportes públicos. |

**Lo que hay que saber con honestidad**
- El clima de la NASA es un promedio de una zona amplia (decenas de kilómetros). Puede no reflejar una lluvia que cayó solo en tu lote.
- La **"salud del suelo"** del mapa **no es un análisis de laboratorio**: es un indicador que estimamos a partir de la cantidad de quemas de la zona.
- Los umbrales de la app (por ejemplo, cuánta agua necesita la soya en cada etapa) son **supuestos orientativos** que deben ajustarse con un ingeniero agrónomo.
- Cuando no tenemos un dato, la app lo dice.

## ¿Funciona? La prueba con la campaña 2023-2024

La pantalla **"Caso 23-24"** reconstruye, día por día, la campaña de verano 2023-2024 en San Julián con datos reales de la NASA. Se mueve una barra por el calendario y se ve qué habría marcado la herramienta cada día. Con una siembra de ejemplo el 15 de noviembre, el semáforo marcó rojo por falta de agua en un período de enero.

Esto muestra **cuándo habría saltado la alerta**. **No** prueba cuánta cosecha se habría salvado.

## ¿Qué beneficio esperamos? (con supuestos)

No prometemos cifras que no podemos comprobar. Un cálculo ilustrativo para que cada persona lo ajuste con sus datos:

> **Beneficio ≈ hectáreas × rendimiento (t/ha) × precio ($/t) × % de pérdida que se evita**

*Ejemplo hipotético, a validar:* un productor con 100 ha, 2,5 t/ha y un precio de referencia de P dólares por tonelada. Si la alerta le ayuda a evitar solo un 1 % de pérdida, el beneficio es 100 × 2,5 × P × 0,01 = 2,5 × P dólares por campaña. Cada supuesto (rendimiento, precio, porcentaje evitado) se debe confirmar con productores y técnicos reales.

Otros beneficios, más difíciles de medir: menos aplicaciones desperdiciadas por lluvia, mejor coordinación entre campo y acopio, y un registro de cada campaña para aprender.

## Uso responsable

- **Una persona decide, no la máquina.** La app sugiere; el técnico o productor decide. Cada recomendación muestra sus números para poder cuestionarla.
- **Privacidad.** Guardamos solo lo necesario: nombre, correo, municipio y los lotes que tú registras. Cada usuario ve solo sus propios datos.
- **Transparencia.** Decimos de dónde viene cada dato y qué supuestos usamos.
- **Uso de IA.** Para programar la aplicación usamos una herramienta de inteligencia artificial (Claude Code). La app hoy calcula con reglas claras y comprobables; estamos agregando una IA que explique las recomendaciones en lenguaje sencillo, siempre con los mismos números que calculó la regla.

## ¿Qué no hace?

- No cubre todos los cultivos: soya de verano, por ahora.
- No reemplaza al técnico agrícola.
- No predice cuánto vas a cosechar.
- No mide el suelo en tu lote.

## Cómo seguir

1. **Validar con el sector:** entrevistar a un productor, un técnico de cooperativa y a Anapo o CAO.
   - ¿Cómo deciden hoy cuándo sembrar o aplicar?
   - ¿Qué datos usan?
   - ¿Qué decisión les gustaría tener más clara?
   - ¿Les serviría una alerta como esta?
2. Ajustar los umbrales con un agrónomo.
3. Ampliar a maíz, sorgo, trigo y ganadería.
4. Enviar avisos automáticos por Telegram.

## Para probarla

Abre la aplicación y entra con una cuenta de prueba (contraseña `Agro2026!`):
- `productor@agroclima.bo`
- `tecnico@agroclima.bo`
- `acopio@agroclima.bo`

Instrucciones de instalación: ver el [README](../README.md). Detalles técnicos: ver [TECNICO.md](TECNICO.md).

---

## Texto para el formulario de problemática del hackathon

**Título:** Limitaciones en la gestión de información agroclimática para la planificación de la producción y el abastecimiento agroindustrial en Santa Cruz.

**1. Situación actual:** Santa Cruz es uno de los principales núcleos agroproductivos de Bolivia (soya, maíz, sorgo, trigo, girasol, caña de azúcar), vinculado al acopio, almacenamiento, transformación y comercialización. Sus ciclos dependen de la lluvia, la temperatura y la humedad del suelo en cada etapa, y la variabilidad climática puede alejar lo producido de lo planificado.

**2. Problema concreto:** Dificultad para consolidar, interpretar y relacionar información agroclimática y productiva de forma localizada y oportuna, lo que aumenta la incertidumbre al decidir cuándo sembrar, aplicar o cosechar y al estimar la materia prima disponible para acopio y agroindustria.

**3. Causas y consecuencias:** Causas: variabilidad entre zonas, datos con distinta actualización y resolución, dificultad de relacionar el clima con la etapa de cada cultivo, e incertidumbre en los rendimientos. Consecuencias: menor anticipación de variaciones de producción, desajustes entre materia prima y operaciones agroindustriales, mayor riesgo operativo y económico, y menor capacidad de respuesta ante eventos climáticos.

**4. Evidencia y justificación:** Según la CAO, la producción agrícola departamental bajó de ~17,33 a 14,37 millones de toneladas (−17,07 %) entre 2023 y 2024, y la superficie de 3,09 a 2,76 millones de hectáreas (−10,83 %). En la campaña de verano 2023-2024 los rendimientos cayeron: soya −36,54 %, sorgo −30,96 %, maíz −20,72 %. En julio de 2024 se reportaron más de 135.000 hectáreas afectadas por sequía en San Julián, Cuatro Cañadas y Pailón. *Nota:* estas cifras prueban las pérdidas, no la falta de información integrada; esa parte se valida con entrevistas al sector.
