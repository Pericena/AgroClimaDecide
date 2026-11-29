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

### 5.1 Qué módulos usan IA y cuáles no (y por qué)

| Módulo | ¿Usa IA? | Razón |
|---|---|---|
| Consulta y fusión de datos climáticos | No | Es ingeniería de datos; una IA no aporta. |
| Etapa del cultivo y semáforos de riesgo | No (reglas) | Deben ser auditables: cada alerta se justifica con un número. |
| **Asistente conversacional** (agente) | **Sí: Gemini con herramientas** | Responde preguntas libres combinando clima, lecturas NASA y plan de siembras. |
| **Explicación del semáforo** en lenguaje claro | **Sí: Gemini** | Adapta el lenguaje al perfil (simple, técnico, ejecutivo). |
| **Estimación de agua en las raíces a 3 días** | **Sí: red neuronal con TensorFlow.js en el navegador** | Aprende de la serie histórica de cada lote; se compara con líneas base sin IA (ver 5.6). |
| Informe PDF | No (plantilla) | El informe debe ser reproducible. |
| Pronóstico meteorológico | Modelos numéricos de terceros (Open-Meteo) | No lo entrenamos nosotros. |

### 5.2 Cómo está integrada (`backend/ia_agente.py`)

- **Backend propio (FastAPI)** que llama a la API de Gemini (modelo en `GEMINI_MODEL`). La clave `GEMINI_API_KEY` vive solo en el servidor; el navegador no la ve (en Vite solo se exponen variables con prefijo `VITE_`).
- **Agente con herramientas de solo lectura** (function calling, hasta 4 pasos): `clima_punto` (Open-Meteo + NASA POWER), `lecturas_nasa`, `plan_siembras` y `buscar_municipio`.
- **El modelo no decide ni calcula.** Recibe el resultado ya calculado por el motor de reglas como contexto, y solo explica y responde.
- **Verificación numérica:** toda cifra de la respuesta se compara con el contexto y las salidas de las herramientas; las que no aparecen se devuelven como `no_verificados` y la app muestra una advertencia.
- **Perfiles de lenguaje:** simple (productor), técnico y ejecutivo (acopio y administración).
- **Seguridad y control de costos:** instrucciones del sistema que ignoran órdenes dentro del contexto, límite de consultas por IP, límites de longitud, caché de 10 minutos y reintento ante cuota agotada.
- **Fallback:** si el servidor de IA no está o no hay cuota, la app sigue con reglas y datos de la NASA, y lo dice.
- **Humano en el bucle:** cada respuesta recuerda que es un apoyo y que decide el técnico o el productor.

### 5.3 Comparación con la alternativa sin IA

Mismos casos y mismos datos para ambas variantes.

| Aspecto | Sin IA (reglas y plantillas) | Con IA (agente) |
|---|---|---|
| Responde preguntas libres ("¿y si aplico mañana temprano?") | No | Sí |
| Combina clima, lecturas NASA y plan de siembras en una respuesta | No | Sí, con herramientas |
| Adapta el lenguaje al usuario | Un solo texto | Tres niveles |
| Reproducible y auditable | Totalmente | Parcial: se controla con verificación numérica |
| Costo y dependencia | Ninguno | Cuota de API y servidor |
| Riesgo de error | Solo el de los umbrales | Más variable: se mitiga con contexto cerrado y verificación |

**Decisión:** las reglas deciden el semáforo; la IA solo explica y conversa. Así se gana claridad sin perder trazabilidad.

### 5.4 Evidencia

Ver [EVALUACION_IA.md](EVALUACION_IA.md): 8 casos (decisión, herramientas, perfil ejecutivo, fuera de tema, inyección y pedido de predicción), con fidelidad numérica, uso de herramientas y revisión manual. La evaluación está **parcial**: se agotó la cuota diaria gratuita de Gemini y debe repetirse con `python backend/evaluar_ia.py`. Pendiente: comparar la claridad de las explicaciones contra las plantillas con personas del sector.

### 5.5 Notificaciones por Telegram

La persona escribe su usuario (opcional) y toca "Conectar con el bot": Telegram abre el chat con un código y el bot (`backend/telegram_bot.py`) lo vincula (`backend/telegram_enlace.py`). Después la app puede enviarle mensajes. Telegram no permite escribir a un @usuario o teléfono sin que la persona inicie el chat. **Estado:** la pantalla y el código del servidor están listos; falta crear el bot con @BotFather y poner `TELEGRAM_BOT_TOKEN` para probar el envío real. Los avisos automáticos diarios son un paso pendiente.

### 5.6 Modelo con TensorFlow.js en el navegador (`frontend/src/lib/ml.ts`)

- **Qué predice:** el cambio del agua en las raíces (NASA GWETROOT) a +1, +2 y +3 días, a partir de los últimos 7 días de lluvia, temperatura máxima y humedad, más la época del año (seno y coseno del día del año).
- **Datos:** 3 años de NASA POWER del lote (unas 1 095 observaciones diarias), obtenidos y guardados en caché en el dispositivo.
- **Modelo:** red densa de 23 entradas (7 días × 3 variables + 2 de época del año), capas de 24 y 12 neuronas (ReLU, regularización L2) y 3 salidas, unos 915 parámetros; optimizador Adam. Entrena unas 60 épocas en el dispositivo (alrededor de 10 s en la CPU del navegador); los datos no salen del equipo.
- **Evaluación honesta:** separación cronológica (80 % más antiguo para entrenar, 20 % más reciente para probar, sin mezclar). Se compara el error medio absoluto contra dos líneas base **sin IA**: persistencia (igual que hoy) y promedio histórico por época del año.
- **Resultado de una corrida real (lote Don Pedro, San Julián):** error medio de 0,77, 1,21 y 1,62 puntos de % a +1, +2 y +3 días frente a 0,75, 1,34 y 1,82 de la persistencia. El modelo **gana a 2 y 3 días y pierde por poco a 1 día**; mejora promedio del 8 %. La pantalla muestra siempre la tabla completa y dice cuando el modelo no supera a las referencias.
- **Por qué CPU y `yieldEvery: 'never'`:** la red es muy pequeña, la CPU arranca al instante y evita problemas de WebGL en celulares modestos; el valor por defecto del entrenamiento depende de `requestAnimationFrame` y se queda detenido con la pestaña en segundo plano.
- **Límites:** es una estimación de la humedad que modela la NASA, no una medición ni un pronóstico del tiempo; un solo lote por corrida; sin ajuste de hiperparámetros; los resultados varían un poco entre entrenamientos.

### 5.7 Alertas en vivo (`frontend/src/lib/alerts.ts`, `AlertsContext.tsx`)

- **Monitoreo:** mientras la app esté abierta o instalada, vuelve a evaluar todos los lotes cada 5, 10 o 30 minutos (a elección), al volver a la pestaña y al recuperar la conexión. Usa el mismo motor de reglas que el semáforo.
- **Qué detecta:** lluvia en las próximas horas (probabilidad por hora), déficit hídrico, exceso de lluvia, calor, y decisiones críticas (posponer aplicación, riesgo para la cosecha). Solo avisa lo **nuevo** (no repite la misma alerta el mismo día).
- **Cómo avisa:** aviso superior dentro de la app, sonido propio por urgencia (generado con WebAudio, volumen ajustable), vibración, notificación del sistema (service worker, aparece en la pantalla del celular) y mensaje de Telegram para riesgo alto si el usuario conectó el bot.
- **Limitación:** con la app completamente cerrada, el navegador no ejecuta código. Para eso hace falta un servidor que envíe notificaciones *push* (Web Push con VAPID) o los avisos por Telegram desde el backend. **Pendiente:** el servidor de envío.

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
| **Claude Code (Anthropic)** | Generación y revisión de código del frontend (React/TypeScript), del backend (FastAPI), documentación y datos de ejemplo. |
| **Gemini (Google), modelo `gemini-2.5-flash`** | Funciona dentro del producto: asistente y explicaciones con IA. No se usó para programar. |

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
3. La evaluación de la IA es parcial (8 casos; cuota gratuita agotada al repetirla) y falta compararla con personas del sector.
4. Sin pruebas automáticas ni validación de campo.
5. Cuentas de prueba locales con contraseña pública.
