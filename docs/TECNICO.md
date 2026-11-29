# AgroClima · Documento técnico

Para el jurado técnico: arquitectura, origen de cada dato, reglas, uso de IA, evidencia, ética y costos.
Todo lo que no está implementado se marca como **pendiente**.

---

## 1. Arquitectura

```
                 ┌────────────────────────────────────────────┐
                 │  Navegador / celular (React 19 + TS + Vite)│
                 │                                            │
  Usuario ─────► │  screens/   UI móvil (Inicio, Mapa, Caso…) │
                 │  data/rules.ts      motor de reglas        │
                 │  data/climate.ts    clientes + caché       │
                 │  data/store.ts      persistencia           │
                 └───────┬───────────────┬──────────────┬─────┘
                         │               │              │
                         ▼               ▼              ▼
                 NASA POWER API    Open-Meteo API   Firebase
                 (clima observado) (pronóstico)     Auth + Realtime DB
                                                    (+ espejo localStorage)

  Opcional:  backend/main.py (FastAPI) ◄── backend/telegram_bot.py ◄── Telegram
```

**Decisiones de diseño**
- **Sin servidor propio para el flujo principal.** El navegador consulta NASA POWER y Open-Meteo directamente (ambas permiten CORS). Menos piezas que mantener y que fallan.
- **Motor de reglas determinista y separado de la UI** (`rules.ts` es una función pura `evaluate(días, índice, siembra)`). Se puede probar sin interfaz y se reutiliza en el caso de prueba histórico.
- **Persistencia con espejo local.** Se escribe en Firebase y en `localStorage`; si Firebase falla o no hay red, la app sigue y avisa.
- **Caché de clima** en el navegador (30 min el actual, 30 días el histórico) para baja conectividad.

## 2. Flujo completo de usuario (demo en vivo)

1. Ingreso con cuenta (rol Productor / Técnico / Acopio).
2. Inicio consulta NASA POWER (últimos 30 días) y Open-Meteo (14 días pasados + 7 previstos) para la parcela.
3. `evaluate()` calcula etapa del cultivo, 3 alertas de riesgo y 3 decisiones.
4. La persona abre una decisión, ve la explicación con números y registra la acción.
5. El registro se guarda en `logs/{uid}` y aparece en el Perfil; el resumen se comparte por WhatsApp o Telegram.

## 3. Origen de los datos (trazabilidad)

| Dato en la app | Fuente | Cómo se obtiene | Notas y límites |
|---|---|---|---|
| Lluvia diaria observada | **NASA POWER**, parámetro `PRECTOTCORR` | `GET power.larc.nasa.gov/api/temporal/daily/point` (comunidad `AG`) | Dato de reanálisis/satélite, resolución de decenas de km: **no mide la lluvia de un lote**. Retraso de 2-3 días. |
| Temperatura máx. y mín. | NASA POWER `T2M_MAX`, `T2M_MIN` | Igual | Misma resolución. |
| Humedad del suelo (zona radicular) | NASA POWER `GWETROOT` (fracción 0–1) | Igual | Es una estimación de modelo, no un sensor en campo. |
| Pronóstico 7 días, hora a hora, viento | **Open-Meteo** | `GET api.open-meteo.com/v1/forecast` | Modelo numérico; la incertidumbre crece con los días. Revisar términos de uso si se comercializa. |
| Días recientes sin dato de NASA | Open-Meteo (`past_days=14`) | Se fusiona en `getWeather()` | La fuente de cada día queda en el campo `source`. |
| Focos de calor agrícolas 2025 por municipio | NASA FIRMS filtrado con máscara agrícola de MapBiomas | Procesado fuera del repo; resultado en `backend/data/municipios_nasa_ready.geojson` | El archivo de entrada (`municipios_2025.geojson.json`) **no está en el repo**: pendiente documentar el procesamiento exacto. |
| Clima anual por municipio (`tmax`, `precip`, `humedad`) | NASA POWER mensual 2025 (promedio anual) | `backend/preparar_datos.py` | Verificado: ninguno de los 56 municipios de Santa Cruz usó el valor de respaldo del script. |
| **Índice de salud del suelo** y **plan de rotación** | **Heurística propia** (`calcular_diagnostico_y_rotacion`) | Función del número de focos, lluvia y humedad | **No es una medición de suelo.** Son reglas por tramos (≥150 focos = crítico, ≥30 = moderado). Debe presentarse como indicador de presión, no como análisis de laboratorio. |
| Límites de municipios (56 de Santa Cruz) | GeoJSON del proyecto | `frontend/public/data/santacruz.geojson` | Simplificado a 3 decimales (~100 m). |
| Contexto de pérdidas 2023-2024 | CAO y reportes públicos | Texto de la problemática | Cifras citadas (producción −17,07 %, soja −36,54 %, 135 mil ha con sequía). |

Los umbrales agronómicos (necesidad de agua por etapa, 50 mm para sembrar, etc.) son **supuestos propios**, no datos. Están marcados así en `rules.ts` y en la app.

## 4. Motor de reglas (`frontend/src/data/rules.ts`)

- **Etapa:** a partir de los días desde la siembra (7 etapas de soja de verano, 125 días de ciclo de referencia).
- **Riesgos:** déficit hídrico (lluvia 7 d pasados + 7 d previstos frente a la necesidad de 14 días y humedad de suelo), exceso de lluvia, estrés por calor.
- **Decisiones:** sembrar, aplicar y cosechar, cada una con semáforo, titular, motivos con cifras y consejo.
- **Semáforo general:** lo definen los riesgos climáticos; una decisión roja solo lo pasa a amarillo.
- Tablas de umbrales completas en el [README](../README.md#8-cómo-decide-la-app-reglas).

## 5. Inteligencia artificial

### 5.1 Estado actual (honesto)

| Módulo | ¿Usa IA? | Razón |
|---|---|---|
| Consulta y fusión de datos climáticos | No | Es ingeniería de datos; una IA no aporta. |
| Etapa del cultivo y semáforos de riesgo | No (reglas) | Deben ser auditables y explicables; cada alerta se justifica con un número. |
| Redacción de la explicación en lenguaje claro | **No todavía**: plantillas de texto | **Pendiente:** módulo de IA generativa (5.2). |
| Pronóstico meteorológico | Modelos numéricos de terceros (Open-Meteo) | No lo entrenamos nosotros. |

> El prototipo hoy **no incluye un modelo de IA propio**. Para el criterio B de la rúbrica falta implementar y evaluar el módulo 5.2.

### 5.2 Módulo de IA propuesto (pendiente de implementar)

**Qué hace:** un LLM (por ejemplo Claude) recibe el resultado ya calculado por el motor de reglas (`Evaluation`: cifras, etapa, alertas) y redacta una explicación breve en lenguaje de campo, adaptada al rol (productor, técnico o acopio), y responde preguntas de seguimiento ("¿y si aplico mañana temprano?").

**Cómo se integra con seguridad**
- La llamada pasa por un **backend propio** (FastAPI): la clave de API nunca va al navegador.
- **El LLM no decide ni calcula**: solo recibe cifras ya verificadas y las explica. Se le exige no inventar números.
- **Verificación automática:** se comprueba que todo número del texto generado exista en la entrada; si no, se descarta y se usa la plantilla determinista.
- **Fallback sin IA:** si no hay red, token o la respuesta falla, se muestra el texto de plantilla (la app ya funciona así hoy).
- **Humano en el bucle:** todo mensaje termina con "apoyo a la decisión, consulta a tu técnico"; el técnico es quien valida decisiones críticas.

### 5.3 Comparación con la alternativa sin IA (plan de evaluación)

Mismos casos de prueba para ambas variantes: la campaña 2023-2024 de San Julián y los 4 lotes de la cuenta Técnico.

| Variante | Qué es | Qué se mide |
|---|---|---|
| **Sin IA** (hoy) | Plantillas de texto sobre el motor de reglas | Referencia |
| **Con IA** (pendiente) | LLM redactando sobre las mismas cifras | Ver métricas abajo |

Métricas propuestas (a medir, **sin resultados aún**):
1. **Fidelidad numérica:** % de explicaciones donde todas las cifras coinciden con el motor (meta: 100 % tras la verificación automática).
2. **Claridad:** puntaje 1–5 dado por 3 a 5 personas del sector (productor, técnico) a ciegas, plantilla vs. IA.
3. **Tasa de rechazo:** % de textos descartados por la verificación y reemplazados por la plantilla.
4. **Latencia y costo por explicación.**

## 6. Evidencia y casos de prueba

**Caso de prueba implementado:** pantalla *Caso 23-24*. Reconstruye la campaña de verano 2023-2024 en San Julián con datos diarios reales de NASA POWER (1 oct 2023 – 30 abr 2024) y evalúa las reglas **cada día**. Produce, con la fecha de siembra elegida:
- Lluvia total, racha seca más larga y días con alerta roja de déficit hídrico.
- Fecha de la primera alerta roja.

**Qué demuestra y qué no**
- Demuestra *cuándo* habría saltado la alerta con datos reales.
- **No demuestra** cuánto rendimiento se habría salvado: no hay datos de rendimiento por lote para comparar.
- Supuestos explícitos (también visibles en la pantalla): siembra hipotética (15 nov por defecto), el pronóstico de 7 días se toma igual a lo observado, umbrales orientativos.

**Pendiente:** pruebas automáticas de `evaluate()` con casos límite (por ejemplo, con Vitest), y validación con al menos un técnico o productor real.

## 7. Uso responsable de datos e IA

| Punto | Estado |
|---|---|
| **Fuentes transparentes y autorizadas** | NASA POWER y Open-Meteo son APIs públicas; ver tabla de la sección 3. Confirmar licencia de uso de FIRMS/MapBiomas. |
| **Privacidad** | Se guardan solo nombre, correo, rol, municipio, coordenadas de parcelas y notas. Las reglas de Firebase impiden que un usuario lea datos de otro. No hay datos personales sensibles ni de terceros. Las coordenadas de un lote son un dato que conviene tratar como privado. |
| **Cuentas de prueba** | Existen solo en el navegador y su contraseña es pública: usarlas solo para demostración. |
| **Sesgos y límites del dato** | NASA POWER tiene resolución gruesa; puede no reflejar una tormenta local. Los umbrales están calibrados de forma genérica para soja, no para variedades ni suelos concretos. |
| **Errores de modelo / alucinaciones** | Ver 5.2: el LLM no calcula; verificación numérica y fallback a plantilla. |
| **Supervisión humana** | La herramienta recomienda, el técnico decide. Cada recomendación muestra sus cifras para poder cuestionarla. |
| **Transparencia** | Se declara el uso de IA para programar (sección 9) y se marcan los supuestos. |

## 8. Viabilidad y sostenibilidad

**Costos (estimación, a completar con precios vigentes)**
- NASA POWER: gratuita. Open-Meteo: gratuita para uso no comercial; revisar plan comercial si la app genera ingresos.
- Firebase: el plan gratuito basta para un piloto con pocos cientos de usuarios (cada usuario guarda pocos KB).
- IA (si se implementa): costo ≈ `consultas por día × (tokens de entrada + salida) × precio por token`. Con explicaciones de ~600 tokens de entrada y ~250 de salida, el costo por explicación es de fracciones de centavo; **confirmar con la tarifa vigente del modelo elegido**. Se puede acotar con caché por parcela y día (el resultado no cambia hasta que cambia el clima).
- Hosting: Firebase Hosting (gratuito para este tamaño).

**Escalabilidad:** el cálculo corre en el dispositivo, así que el costo por usuario adicional es casi cero; los cuellos de botella son los límites de las APIs públicas (se mitigan con caché y consulta por zona en una sola llamada, ya implementada para Acopio).

**Usuarios y mantenimiento:** técnicos de cooperativas, gremios y municipios, y productores medianos; acopio y agroindustria como usuario secundario. Mantenimiento: ajustar umbrales cada campaña con un agrónomo y vigilar cambios de las APIs. *Pendiente:* definir quién será el responsable después del evento.

## 9. Declaración de uso de IA generativa

| Herramienta | Para qué se usó |
|---|---|
| **Claude Code (Anthropic)** | Generación y revisión de código del frontend (React/TypeScript), documentación y datos de ejemplo. |

**Decisiones y componentes del equipo** *(completar con tu equipo antes de la presentación)*:
- Elección del reto y de la problemática.
- Definición de los umbrales agronómicos y su validación.
- Elección de fuentes de datos, roles de usuario y diseño de la experiencia.
- Backend FastAPI y bot de Telegram: indicar quién los desarrolló.

## 10. Bonus

| Ítem | Estado |
|---|---|
| Funcionamiento offline / baja conectividad | **Parcial:** caché de clima y espejo local de datos. No es un modo offline completo ni modelo local. |
| Idioma inglés | **Pendiente.** |
| Técnica avanzada de IA con mejora medida | **Pendiente.** |

## 11. Repositorio y reglas del evento

- Estructura de carpetas y módulos: ver [README](../README.md#11-estructura-del-proyecto).
- **Historial de commits:** la regla pide un historial continuo durante las 12 horas del evento y rechaza un único commit masivo. Conviene hacer commits pequeños y frecuentes desde el inicio y no subir código compilado (`dist/` ya está ignorado).
- **Code freeze:** detener cambios 30 minutos antes del pitch.
- Secretos: `.env` no se versiona; solo `.env.example`.

## 12. Limitaciones conocidas

1. Un cultivo, tres decisiones, resolución de clima gruesa.
2. El "índice de salud del suelo" es una heurística, no una medición.
3. Sin IA generativa implementada todavía.
4. Sin pruebas automáticas ni validación de campo.
5. Cuentas de prueba locales con contraseña pública.
