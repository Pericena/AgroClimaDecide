# Guion del video demo y del pitch

Dos versiones: **video corto (90 s)** para redes y presentación, y **pitch en vivo (5 min)** para el jurado. Todo lo que muestres debe ser real y funcionar en vivo.

---

## Antes de grabar o presentar (lista de control)

- [ ] `npm run dev` corriendo y con internet (necesita NASA POWER y Open-Meteo).
- [ ] Probar el flujo completo una vez, 10 minutos antes. Si la red falla, la app usa la última consulta guardada.
- [ ] Cerrar sesión para empezar desde la pantalla de ingreso.
- [ ] Navegador en vista móvil (F12 → icono de dispositivo → 412×915) o abrir en el celular.
- [ ] Notificaciones apagadas y escritorio limpio.
- [ ] Tener a mano la página de aterrizaje: http://localhost:5173/ (página pública)
- [ ] Respaldo: un video grabado del flujo, por si falla el internet.

**Cómo grabar en Windows:** `Win + G` (Barra de juegos → Capturar) o OBS Studio. Graba en 1080p, micrófono cerca y una sola toma por escena.

---

## Video corto (90 segundos)

| Tiempo | Pantalla | Qué decir |
|---|---|---|
| 0:00–0:10 | Landing: titular y cifras | "En 2024, el rendimiento de la soya en Santa Cruz cayó 36 %. El clima manda, pero las decisiones llegan tarde." |
| 0:10–0:25 | Ingreso → entrar como **Productor** | "AgroClima le dice al productor, con un semáforo, si hoy conviene sembrar, aplicar o cosechar." |
| 0:25–0:45 | Inicio: clima, etapa del cultivo, semáforo | "Toma el clima real de su lote desde la NASA y el pronóstico a 7 días, y lo cruza con la etapa del cultivo." |
| 0:45–1:00 | Abrir **Aplicar** → "¿Por qué?" y gráfico | "No es una caja negra: cada alerta trae los números. Aquí, 17 milímetros previstos: conviene posponer la aplicación." |
| 1:00–1:12 | **Caso 23-24**: mover el deslizador | "Reconstruimos la campaña 2023-2024 con datos reales y vemos cuándo habría saltado la alerta de déficit hídrico." |
| 1:12–1:22 | **Mapa**: tocar un municipio | "Y el mapa de los 56 municipios de Santa Cruz, con quemas y plan de rotación." |
| 1:22–1:30 | Botón WhatsApp / pantalla final | "Se envía por WhatsApp o Telegram. AgroClima: decide con certeza." |

---

## Pitch en vivo (5 minutos)

| Min | Parte | Contenido |
|---|---|---|
| 0:00–0:40 | **Problema** | Sector Agroindustria y logística. Cifras CAO: −17 % producción, −36,5 % soya, 135 mil ha con sequía. "Quien decide cuándo sembrar o aplicar lo hace con poca anticipación." |
| 0:40–1:00 | **Quién usa y qué decide** | Técnico o productor mediano de soja en San Julián; acopio como usuario secundario. Tres decisiones: sembrar, aplicar, cosechar. |
| 1:00–3:30 | **Demo en vivo (flujo completo)** | 1) Ingreso como Técnica: panel de 4 lotes con KPI y cartera por riesgo. 2) Abrir un lote: clima, etapa, semáforo. 3) Decisión Aplicar: "¿Por qué?", gráfico 14 días, registrar la acción. 4) Caso 23-24: deslizador y primera alerta roja. 5) Mapa: municipio y plan de rotación. 6) Compartir por WhatsApp. 7) Cambiar a **Acopio**: riesgo por zona. |
| 3:30–4:10 | **Datos e IA, con honestidad** | De dónde salen los datos (NASA POWER, Open-Meteo, FIRMS, MapBiomas). Qué módulos usan reglas y cuáles IA. Supuestos y límites. Una persona decide. |
| 4:10–4:40 | **Impacto y viabilidad** | Fórmula: hectáreas × rendimiento × precio × % de pérdida evitada, con supuestos explícitos. Costo casi cero por usuario; cálculo en el dispositivo. |
| 4:40–5:00 | **Cierre y validación** | "Lo siguiente: validar con productores, ajustar umbrales con agrónomos y ampliar a más cultivos." |

### Frases que conviene decir (y que son ciertas)

- "No reemplazamos al técnico: damos apoyo a la decisión con los números a la vista."
- "El clima de la NASA es de zona amplia; por eso lo marcamos como supuesto."
- "El índice de suelo es una estimación por quemas, no un análisis de laboratorio."

### Lo que NO conviene decir

- Que la app "predice la cosecha" o "evita X % de pérdidas": no está medido.
- Que la salud del suelo se midió en campo.
- Que usa IA generativa, **si esa parte aún no está implementada**. Describe solo lo que funciona.

---

## Preguntas técnicas probables (3 minutos de interrogatorio)

Cualquier integrante debe poder responder:

| Pregunta | Respuesta corta |
|---|---|
| ¿Cómo está armada la arquitectura? | Frontend React + TypeScript que consulta NASA POWER y Open-Meteo directo; motor de reglas puro en `rules.ts`; Firebase para sesión, roles y datos; espejo local para baja conectividad. |
| ¿Por qué reglas y no un modelo de IA para decidir? | Deben ser explicables y auditables: cada alerta se justifica con un número. La IA es más útil para redactar la explicación, no para calcular. |
| ¿Qué pasa si falla el internet? | Se usa la última consulta guardada y la app avisa; los datos del usuario tienen copia local. |
| ¿Cómo se protegen los datos? | Reglas de Firebase: cada usuario lee y escribe solo lo suyo; no se guardan datos sensibles; la clave de Firebase va en `.env` fuera del repositorio. |
| ¿Qué límites tienen los datos? | Resolución gruesa de NASA POWER; umbrales genéricos para soya; el índice de suelo es una heurística. |
| ¿Cómo lo probaron? | Caso de prueba con la campaña 2023-2024 de San Julián con datos diarios reales. Muestra cuándo saltaría la alerta, no cuánto rendimiento se salvaría. |
| ¿Cómo escala y cuánto cuesta? | El cálculo corre en el dispositivo; el costo por usuario adicional es casi cero. Los límites son las APIs públicas, mitigados con caché. |
| ¿Qué herramientas de IA usaron? | Claude Code para programar; ver la declaración en `docs/TECNICO.md`. |

---

## Material de apoyo

- Landing de marketing: `/ (página pública)`
- Resumen no técnico: [NO_TECNICO.md](NO_TECNICO.md)
- Documento técnico: [TECNICO.md](TECNICO.md)
