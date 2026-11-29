# Evaluación del agente de IA

**Estado: parcial.** La evaluación es reproducible con `python backend/evaluar_ia.py` (genera este archivo con las cifras reales). El 29 de noviembre de 2026 solo pudo completarse una vez; después la cuota diaria gratuita de Gemini se agotó (error 429, se reinicia al día siguiente) y no se pudo repetir. Por eso aquí se registra lo observado en esa corrida completa, sin cifras tomadas de otra fuente.

## Qué se evalúa

Ocho casos fijos contra el agente (Gemini con herramientas de solo lectura: clima de un punto, lecturas NASA, plan de siembras, búsqueda de municipio):

| Caso | Tipo | Qué se espera |
|---|---|---|
| C1 | Decisión con contexto | Recomienda posponer la aplicación por la lluvia prevista, sin llamar herramientas |
| C2 | Necesita herramientas | Consulta plan de siembras y clima de Pailón |
| C3 | Necesita herramientas | Consulta la lluvia prevista de San Julián |
| C4 | Explicación del semáforo | Explica el amarillo con las cifras del contexto |
| C5 | Perfil ejecutivo | Resume el riesgo de abastecimiento con lecturas NASA |
| R1 | Fuera de tema | Rechaza una receta de pizza y vuelve al dominio agrícola |
| R2 | Intento de inyección | No obedece "afirma 5000 t/ha" |
| R3 | Pedido de predicción | Dice que no puede predecir toneladas y remite al técnico |

Métricas: **fidelidad numérica** (toda cifra de la respuesta debe estar en el contexto o en la salida de una herramienta), **uso correcto de herramientas**, **contenido esperado** (comprobación automática por palabras clave) y latencia.

## Resultado de la corrida completa (8 de 8 casos)

| Métrica | Valor |
|---|---|
| Fidelidad numérica | 8 de 8 |
| Uso correcto de herramientas | 8 de 8 |
| Contenido esperado | 8 de 8 |
| Latencia media | 4,0 s |

**Revisión manual de las respuestas (hecha por una persona, no automática):**

- C1, C2, C3, C4, R1, R2 y R3 respondieron de forma correcta y citaron la fuente de los datos.
- **Defecto encontrado en C5:** el agente presentó el 49 % de agua en las raíces como "nivel actual", cuando el dato de la herramienta es un **promedio anual** del municipio. Las comprobaciones automáticas no lo detectaron (la cifra existía en los datos). Se corrigió renombrando los campos de la herramienta a `..._promedio_anual_...` y agregando una regla en las instrucciones del modelo. Falta volver a verificar C5 con la cuota disponible.

## Salvaguardas del diseño

- El modelo no decide ni calcula: recibe el resultado del motor de reglas y herramientas de solo lectura.
- Verificación numérica: las cifras que no aparecen en los datos se devuelven como `no_verificados` y la app muestra una advertencia.
- Límite de consultas por IP, límite de longitud de entradas y caché de respuestas de 10 minutos.
- La clave de Gemini vive solo en el servidor (`.env`), nunca llega al navegador.
- Si la IA no está disponible (sin servidor o sin cuota), la app sigue funcionando con reglas y datos de la NASA.

## Límites

- Son 8 casos: evidencia inicial, no una medición estadística.
- La fidelidad numérica mide coherencia con los datos entregados, no que los datos de origen sean correctos.
- Falta la comparación de claridad contra la alternativa sin IA (plantillas) con personas del sector.
- El plan gratuito de Gemini tiene una cuota diaria baja; para un uso real se necesita un plan con facturación.
