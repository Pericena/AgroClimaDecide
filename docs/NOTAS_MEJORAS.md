# Notas de producto: SEO, PWA, UX y despliegue

Registro de lo decidido y de lo que sigue pendiente. Objetivo: que la propuesta se vea profesional, se entienda sola y se pueda probar con un enlace.

## Estructura del sitio

| Dirección | Qué es | Para qué |
|---|---|---|
| `/` | Página pública (landing) | Marketing y SEO: problema, cómo funciona, datos, preguntas frecuentes |
| `/app/` | La aplicación (PWA) | Uso real; `noindex` porque está tras un ingreso |

Separar las dos evita que el buscador vea una pantalla de ingreso vacía y deja el texto indexable en la landing.

## SEO (hecho)

- [x] `title` y `description` (≤160 caracteres) con palabras clave reales: soya, Santa Cruz, cuándo sembrar.
- [x] URL canónica, `robots.txt` y `sitemap.xml`.
- [x] Open Graph y Twitter Card con imagen 1200×630 (`og-image.png`) para que se vea bien al compartir en WhatsApp o redes.
- [x] Datos estructurados JSON-LD: `WebApplication` y `FAQPage`.
- [x] Un solo `h1`, secciones con encabezados, `lang="es"`, enlace "Saltar al contenido".
- [ ] Registrar el sitio en Google Search Console y enviar el sitemap (lo hace una persona con la cuenta).
- [ ] Medir con Lighthouse (rendimiento, accesibilidad, SEO, PWA) y anotar los puntajes reales.
- [ ] Dominio propio (opcional); hoy se usa `pericena.github.io`.

## PWA (hecho)

- [x] `manifest.webmanifest` con íconos 192 y 512, ícono *maskable* y accesos directos (Mapa, Caso 23-24).
- [x] Service worker: la app y el mapa cargan sin red desde la última visita; el clima usa su propia caché de la última consulta.
- [x] Botón "Instalar AgroClima" en Perfil (Android/Chrome) e indicación para iPhone (Safari → Añadir a pantalla de inicio).
- [x] Aviso de "Sin conexión" cuando se pierde la red.
- Límite: sin internet **no** se obtienen datos nuevos de clima. Es un modo de baja conectividad, no un modo offline completo.

## UX y UI (hecho)

- [x] Guía de 4 pasos la primera vez que se entra; se puede repetir desde Ayuda.
- [x] Botón **?** en Inicio y en Perfil: significado del semáforo, glosario (etapa, déficit hídrico, humedad del suelo, ventana de aplicación) y fuentes.
- [x] Lenguaje simple y cada alerta con su motivo y números.
- [x] Información ordenada por rol: Productor (mis lotes), Técnico (cartera por riesgo), Acopio (zonas).
- [x] Accesibilidad: foco visible, objetivos táctiles de al menos 44 px, respeto a "reducir movimiento", etiquetas en botones de icono.
- [x] En la versión publicada no se muestran mensajes técnicos de desarrollo.

## Despliegue

- [x] GitHub Pages con GitHub Actions (`.github/workflows/deploy.yml`): cada push a `main` publica.
- [x] Funciona con las cuentas de prueba sin configurar nada.
- [ ] Cuentas reales en producción: agregar los secretos de Firebase y el dominio autorizado (ver README, sección 12).

## Pendiente de más peso para ganar

1. **IA generativa**: hoy el prototipo usa reglas y plantillas. El criterio B de la rúbrica (25 puntos) lo pide.
2. **Validación con el sector**: al menos una entrevista a un productor o técnico.
3. **Pruebas automáticas** del motor de reglas y métricas de evaluación.
4. **Commits frecuentes y pequeños** durante el evento (la regla rechaza un único commit masivo).
5. **Video demo** siguiendo `docs/GUION_DEMO.md`.
6. Inglés (bonus) y modo offline más completo (bonus).

## Criterios de diseño que seguimos

- Un solo mensaje principal por pantalla; lo demás se explica al tocar.
- Mostrar de dónde sale cada dato y qué supuestos tiene.
- Una persona decide; la app muestra sus cifras para poder cuestionarla.
- No prometer lo que no está medido.
