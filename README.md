# AgroClima · Santa Cruz

**Apoyo a la decisión agroclimática para productores y técnicos de soja en Santa Cruz, Bolivia.**
Prototipo para el Hackathon Regional 2026 (Sede Santa Cruz), Reto 2: *Producir con más certeza, decidir bien en el campo*.

> Ayudamos a técnicos y productores medianos de soja a decidir **cuándo sembrar, aplicar o cosechar** en un municipio concreto (San Julián), y lo comprobamos con datos climáticos históricos, usando la campaña de verano 2023-2024 como caso de prueba.

La app cruza clima satelital (NASA POWER) y pronóstico (Open-Meteo) con la etapa del cultivo y devuelve un **semáforo** (verde, amarillo, rojo) con explicaciones en lenguaje claro y los números que las respaldan.

> 📘 **Documentación para la evaluación:** [Documento técnico](docs/TECNICO.md) (arquitectura, fuentes de datos, IA, evidencia, ética, costos) · [Resumen no técnico](docs/NO_TECNICO.md) (problema, beneficio, de dónde salen los datos, texto del formulario) · [Guion del video demo y pitch](docs/GUION_DEMO.md) · Video animado: `/video.html` (equipo: Luishiño, Valeria y Ariene) · Página pública: `/` al correr la app. · [Notas de SEO, PWA y UX](docs/NOTAS_MEJORAS.md).

---

## Contenido

1. [Qué incluye](#1-qué-incluye)
2. [Requisitos](#2-requisitos)
3. [Instalación paso a paso](#3-instalación-paso-a-paso)
4. [Configurar Firebase](#4-configurar-firebase)
5. [Ejecutar la app](#5-ejecutar-la-app)
6. [Usuarios y roles](#6-usuarios-y-roles)
7. [Cómo usar cada pantalla](#7-cómo-usar-cada-pantalla)
8. [Cómo decide la app (reglas)](#8-cómo-decide-la-app-reglas)
9. [Datos y fuentes](#9-datos-y-fuentes)
10. [Enviar alertas por WhatsApp y Telegram](#10-enviar-alertas-por-whatsapp-y-telegram)
11. [Estructura del proyecto](#11-estructura-del-proyecto)
12. [Publicar la app](#12-publicar-la-app)
13. [Problemas frecuentes](#13-problemas-frecuentes)
14. [Límites y próximos pasos](#14-límites-y-próximos-pasos)

---

## 1. Qué incluye

| Pantalla | Para qué sirve |
|---|---|
| **Ingreso** | Iniciar sesión, crear cuenta (correo o Google) o usar cuentas de prueba. |
| **Elección de rol** | Productor, Técnico o Acopio/agroindustria (solo en cuentas nuevas). |
| **Inicio** | Clima por hora, semáforo del día, etapa del cultivo, KPI y decisiones. |
| **Detalle de decisión** | Por qué se recomienda sembrar, aplicar o cosechar, con gráfico de 14 días. |
| **Mapa** | Los 56 municipios de Santa Cruz con 5 capas (quemas, salud del suelo, agua en raíces, calor máximo, lluvia anual) y 4 tipos de mapa (claro, calles, satélite, relieve). El usuario puede **marcar su parcela** y ver el clima de 7 días y las lecturas de la NASA solo de ese punto. |
| **Qué sembrar** | En Inicio y en el Mapa: lecturas de los satélites (quemas, salud de la tierra, calor máximo, agua en las raíces) y la secuencia de siembras recomendada (1ra, 2da, 3ra). |
| **Analítica dinámica** | Panel que el usuario manipula: variable (lluvia, temperatura, agua en raíces), periodo, agrupación, comparación con el año anterior y umbrales ajustables. Los indicadores y gráficos se recalculan al instante; se puede tocar un indicador para ver los días. |
| **Modelo de IA en el navegador** | Red neuronal con **TensorFlow.js** que aprende de 3 años de datos de la NASA del lote y estima el agua en las raíces a 1, 2 y 3 días. Muestra su error frente a dos referencias sin IA. |
| **Alertas en vivo** | Revisa los lotes cada 5, 10 o 30 minutos y avisa al instante con sonido, vibración, aviso en pantalla, notificación del sistema y Telegram. Bandeja de alertas con la campana. |
| **Asistente con IA** | Agente con Gemini y herramientas (clima, lecturas NASA, plan de siembras). Tres niveles de lenguaje y verificación de cifras. Requiere el backend. |
| **Informe en PDF** | Documento del lote con semáforo, decisiones, gráfico, lecturas NASA y plan de siembras. Se genera en el dispositivo. |
| **Avisos por Telegram** | El usuario conecta su Telegram con el bot (Perfil → Notificaciones). Requiere el backend y el token del bot. |
| **Panel de administración** | Rol Administrador: usuarios y roles, parcelas, riesgo climático global, actividad, estado de las fuentes y descarga en CSV. |
| **Caso 23-24** | Reconstrucción de la campaña 2023-2024 en San Julián, día por día. |
| **Perfil** | Parcelas, registro de campaña, fuentes y cerrar sesión. |

También incluye:
- Botones para enviar el resumen por **WhatsApp** y **Telegram**.
- Un **backend FastAPI** y un **bot de Telegram** (opcionales) para alertas automáticas.
- Caché local de los datos climáticos para zonas con poca conectividad.

**Tecnologías:** React 19 + TypeScript (TSX) + Vite, Leaflet, Firebase (Authentication + Realtime Database), NASA POWER, Open-Meteo, FastAPI (opcional).

---

## 2. Requisitos

- **Node.js 20 o superior** (probado con 22) y npm. Descarga: https://nodejs.org
- **Git**.
- Una cuenta de **Google** para Firebase (solo si usarás cuentas reales).
- **Python 3.10 o superior** (solo si usarás el backend o el bot de Telegram).
- Conexión a internet para consultar NASA POWER y Open-Meteo.

Comprueba tus versiones:

```powershell
node -v
npm -v
git --version
```

---

## 3. Instalación paso a paso

### 3.1 Clonar el repositorio

```powershell
git clone https://github.com/Pericena/AgroClimaDecide.git
cd AgroClimaDecide
```

### 3.2 Instalar dependencias del frontend

```powershell
cd frontend
npm install
```

### 3.3 Crear el archivo `.env`

El archivo `.env` **no está en el repositorio** (contiene claves). Se crea en la **carpeta raíz** del proyecto (junto a `README.md`, no dentro de `frontend`).

```powershell
cd ..
copy .env.example .env
```

Abre `.env` y completa los valores con los de tu proyecto de Firebase (ver [sección 4](#4-configurar-firebase)):

```env
VITE_EVAL_FIREBASE_API_KEY=
VITE_EVAL_FIREBASE_AUTH_DOMAIN=
VITE_EVAL_FIREBASE_DATABASE_URL=
VITE_EVAL_FIREBASE_PROJECT_ID=
VITE_EVAL_FIREBASE_STORAGE_BUCKET=
VITE_EVAL_FIREBASE_MESSAGING_SENDER_ID=
VITE_EVAL_FIREBASE_APP_ID=
VITE_EVAL_FIREBASE_MEASUREMENT_ID=
```

> **Importante:** nunca subas `.env` al repositorio. Ya está en `.gitignore`.
> Si no completas el `.env`, la app igual funciona con las **cuentas de prueba** (sección 6); solo faltarán las cuentas reales y Google.

---

## 4. Configurar Firebase

Solo necesitas esto para **cuentas reales** (crear cuenta, Google) y para guardar datos en la nube. Las cuentas de prueba funcionan sin Firebase.

### 4.1 Crear el proyecto y la app web

1. Entra a https://console.firebase.google.com y crea un proyecto (o usa el que ya tienes).
2. En **Configuración del proyecto → General → Tus apps**, agrega una **app web** (icono `</>`).
3. Copia los valores de `firebaseConfig` y pégalos en tu `.env`:

| Valor de Firebase | Variable del `.env` |
|---|---|
| `apiKey` | `VITE_EVAL_FIREBASE_API_KEY` |
| `authDomain` | `VITE_EVAL_FIREBASE_AUTH_DOMAIN` |
| `databaseURL` | `VITE_EVAL_FIREBASE_DATABASE_URL` |
| `projectId` | `VITE_EVAL_FIREBASE_PROJECT_ID` |
| `storageBucket` | `VITE_EVAL_FIREBASE_STORAGE_BUCKET` |
| `messagingSenderId` | `VITE_EVAL_FIREBASE_MESSAGING_SENDER_ID` |
| `appId` | `VITE_EVAL_FIREBASE_APP_ID` |
| `measurementId` | `VITE_EVAL_FIREBASE_MEASUREMENT_ID` |

### 4.2 Activar Authentication

1. Ve a **Build → Authentication → Comenzar**.
2. En la pestaña **Sign-in method**, activa:
   - **Correo electrónico/contraseña**.
   - **Google** (elige un correo de soporte del proyecto).
3. En **Settings → Authorized domains**, verifica que esté `localhost` (y agrega tu dominio cuando publiques la app).

### 4.3 Crear Realtime Database y publicar las reglas

1. Ve a **Build → Realtime Database → Crear base de datos** (elige la región y modo bloqueado).
2. Copia la **URL** que aparece arriba (por ejemplo `https://tu-proyecto-default-rtdb.firebaseio.com`) en `VITE_EVAL_FIREBASE_DATABASE_URL`.
3. Abre la pestaña **Reglas** y pega el contenido de [`database.rules.json`](database.rules.json), luego pulsa **Publicar**:

```json
{
  "rules": {
    "users":  { "$uid": { ".read": "auth != null && auth.uid === $uid", ".write": "auth != null && auth.uid === $uid" } },
    "fields": { "$uid": { ".read": "auth != null && auth.uid === $uid", ".write": "auth != null && auth.uid === $uid" } },
    "logs":   { "$uid": { ".read": "auth != null && auth.uid === $uid", ".write": "auth != null && auth.uid === $uid" } }
  }
}
```

Estas reglas hacen que **cada usuario solo lea y escriba sus propios datos**. Solo las cuentas marcadas como administradoras pueden leer los de todos.

**Crear un administrador real:** primero que esa persona cree su cuenta; luego, en Firebase → Authentication copia su **UID**, y en Realtime Database agrega el nodo `admins/<UID>` con valor `true`. Al entrar, además debe tener `role: "admin"` en `users/<UID>` para ver el panel.

### 4.4 Qué se guarda en Firebase

| Ruta | Contenido |
|---|---|
| `users/{uid}` | Perfil: nombre, correo, **rol**, municipio. |
| `fields/{uid}/{id}` | Parcelas: nombre, municipio, coordenadas, fecha de siembra, superficie, cliente. |
| `logs/{uid}/{id}` | Registro de campaña: siembras, aplicaciones, cosechas y notas. |

Además, todo se espeja en el navegador (`localStorage`). Si Firebase falla o no hay señal, la app sigue funcionando con la copia local y avisa que no pudo sincronizar.

### 4.5 Probar que quedó bien

1. Reinicia el servidor (`npm run dev`).
2. En la pantalla de ingreso, **Crear cuenta** con un correo nuevo.
3. Elige tu rol y municipio. Debe aparecer el usuario en **Authentication → Users** y sus datos en **Realtime Database**.

---

## 5. Ejecutar la app

### 5.1 Frontend (lo único necesario)

```powershell
cd frontend
npm run dev
```

Abre http://localhost:5173 (página pública) y http://localhost:5173/app/ (la aplicación). En el computador se ve dentro de un marco de teléfono; en el celular ocupa toda la pantalla.

Para verla desde tu celular en la misma red Wi-Fi, usa la dirección `Network` que imprime Vite (por ejemplo `http://192.168.1.20:5173`).

Otros comandos:

```powershell
npm run build     # revisa tipos y genera la carpeta dist/
npm run preview   # sirve la versión de producción
```

### 5.2 Backend FastAPI (opcional)

El frontend **no depende** del backend: consulta NASA POWER y Open-Meteo directamente. El backend se usa para el bot de Telegram.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install fastapi uvicorn requests python-dotenv
.\.venv\Scripts\python -m uvicorn main:app --port 8000
```

Comprueba en http://127.0.0.1:8000 (debe responder `status: online`) y en http://127.0.0.1:8000/docs.

### 5.3 IA con Gemini (asistente y explicaciones)

1. Crea una clave en https://aistudio.google.com/apikey.
2. En el `.env` de la **raíz** agrega (sin prefijo `VITE_`, para que nunca llegue al navegador):

```env
GEMINI_API_KEY=tu_clave
GEMINI_MODEL=gemini-2.5-flash
```

3. Con el backend encendido (5.2) y la app en `npm run dev`, abre **Inicio → Asistente IA**.
4. Comprueba el estado en http://127.0.0.1:8000/api/ia/estado (`"activa": true`).

El plan gratuito de Gemini tiene una **cuota diaria baja**: si se agota, la app muestra un aviso y sigue funcionando con reglas y datos de la NASA. Las respuestas se guardan 10 minutos para ahorrar cuota.

**Evaluación de la IA:** `python evaluar_ia.py` (dentro de `backend`) ejecuta 8 casos y escribe `docs/EVALUACION_IA.md`.

**App publicada:** el sitio de GitHub Pages no incluye el backend, así que allí el asistente indica que no está conectado. Para una demostración con IA, usa la app local (`npm run dev`) con el backend, o publica el backend en un servicio de hosting y define el secreto `VITE_API_URL`.

### 5.4 Notificaciones por Telegram (opcional)

Telegram no permite enviar mensajes a un @usuario o teléfono sin que la persona inicie el chat. Por eso el flujo es:

1. En Telegram, habla con **@BotFather**, envía `/newbot` y copia el **token**.
2. Agrega `TELEGRAM_BOT_TOKEN=...` al `.env` de la raíz.
3. Con el backend encendido, en otra terminal:

```powershell
cd backend
.\.venv\Scripts\python telegram_bot.py
```

4. En la app: **Perfil → Notificaciones → Conectar con el bot de Telegram**, pulsa **Iniciar** y envía un mensaje de prueba.

El bot también responde con un diagnóstico si le envías la ubicación GPS de tu parcela.

---

## 6. Usuarios y roles

### 6.1 Cuentas de prueba

Aparecen en la pantalla de ingreso. Toca una para completar el formulario y pulsa **Entrar**.

| Rol | Correo | Contraseña |
|---|---|---|
| Productor | `productor@agroclima.bo` | `Agro2026!` |
| Técnica de cooperativa | `tecnico@agroclima.bo` | `Agro2026!` |
| Acopio / agroindustria | `acopio@agroclima.bo` | `Agro2026!` |
| Administrador | `admin@agroclima.bo` | `Agro2026!` |

Estas cuentas **viven en el navegador**, no en Firebase. Sus datos de ejemplo se crean al primer ingreso y se conservan después. Si borras los datos del navegador, se vuelven a crear. Cámbialas o quítalas antes de una demostración pública (están en `DEMO_USERS`, archivo `frontend/src/AppContext.tsx`).

### 6.2 Qué ve cada rol

| Rol | Pantalla de inicio | Indicadores (KPI) |
|---|---|---|
| **Productor** | Sus lotes, clima y semáforo de la parcela elegida. | Parcelas, superficie y hectáreas en riesgo, lotes en riesgo o favorables, lluvia promedio, lotes por cosechar. |
| **Técnico** | Igual, con el cliente de cada lote. | "Panel del técnico": productores atendidos y cartera de lotes ordenada por riesgo. |
| **Acopio** | Riesgo esperado en 10 zonas soyeras de Santa Cruz. | Zonas monitoreadas, % favorables, zonas en riesgo, lluvia prevista y zona más seca. |
| **Administrador** | Panel con todos los usuarios, parcelas y actividad. | Usuarios por rol, parcelas, superficie, riesgo climático global, estado de NASA POWER / Open-Meteo. |

### 6.3 Cuentas reales

Con Firebase configurado: **Crear cuenta** → correo y contraseña (o Google) → elegir rol y municipio. El rol queda guardado en `users/{uid}`.

---

## 7. Cómo usar cada pantalla

1. **Ingreso:** elige una cuenta de prueba o crea la tuya.
2. **Inicio:**
   - Arriba, los chips con tus parcelas; toca uno para cambiar de lote. **+ Parcela** agrega otra.
   - La tarjeta verde muestra el clima actual y las próximas horas.
   - La franja de color es el **semáforo del día** (verde: favorable, amarillo: atención, rojo: riesgo alto).
   - **Etapa del cultivo:** días desde la siembra y días a cosecha.
   - **Qué decidir hoy:** Sembrar, Aplicar y Cosechar. Toca una para ver el detalle.
   - Los botones de **WhatsApp** y **Telegram** envían el resumen.
3. **Detalle de decisión:** explicación con números, gráfico de lluvia y temperatura (7 días pasados y 7 previstos), riesgos vigilados y botón para **registrar la acción** en tu campaña.
4. **Nueva parcela (+):** nombre, municipio, ubicación (centro del municipio o tu GPS), fecha de siembra, superficie y cliente (técnicos).
5. **Mapa:** alterna entre *Presión de quemas* y *Salud del suelo*. Toca un municipio para ver clima anual, suelo, alerta y plan de rotación; desde ahí puedes ver sus decisiones o agregar una parcela.
6. **Caso 23-24:** mueve el deslizador para ver qué habría marcado la herramienta cada día. Puedes cambiar la fecha de siembra supuesta.
7. **Perfil:** tus parcelas (eliminar), notas de campo, registro de campaña y cerrar sesión.

---

## 8. Cómo decide la app (reglas)

Las reglas son **simples y explicables**. Están en `frontend/src/data/rules.ts`.

> **Supuesto agronómico:** los umbrales son orientativos y deben ajustarse con criterio de un agrónomo local.

### 8.1 Etapas de la soja de verano (días desde la siembra)

| Etapa | Días | Necesidad de agua (mm/semana) |
|---|---|---|
| Emergencia | 0–10 | 20 |
| Crecimiento vegetativo | 10–40 | 30 |
| Floración (R1–R2) | 40–60 | 40 |
| Formación de vainas (R3–R4) | 60–80 | 45 |
| Llenado de grano (R5–R6) | 80–105 | 45 |
| Madurez (R7–R8) | 105–125 | 15 |
| Lista para cosecha | 125+ | 0 |

### 8.2 Riesgos vigilados

| Riesgo | Amarillo | Rojo |
|---|---|---|
| **Déficit hídrico** | Lluvia (7 d pasados + 7 d previstos) < 70 % de la necesidad de 14 días, o humedad de suelo < 30 % | < 40 % de la necesidad, o humedad de suelo < 20 % |
| **Exceso de lluvia** | ≥ 35 mm en 3 días o ≥ 130 mm en la semana | ≥ 60 mm en 3 días o ≥ 200 mm en la semana |
| **Estrés por calor** | Máxima ≥ 35 °C en 3 días | Máxima ≥ 38 °C en 3 días (en etapas sensibles) |

### 8.3 Decisiones

- **Sembrar:** verde si hay ≥ 50 mm entre los 10 días pasados y los 5 siguientes y el suelo está sobre 45 %. Amarillo desde 25 mm. Rojo debajo de eso.
- **Aplicar:** rojo si se prevén ≥ 5 mm hoy o mañana (lavado) o si hay déficit hídrico rojo (*"conviene postergar la aplicación"*). Amarillo con viento ≥ 15 km/h o calor ≥ 34 °C. No aplica en madurez ni cosecha.
- **Cosechar:** desde el día 105. Rojo con ≥ 15 mm en 3 días; verde si hay días secos y el cultivo ya está maduro.

El **semáforo general** del lote lo definen los riesgos climáticos. Una decisión roja, como posponer una aplicación, solo lo pasa a amarillo.

---

## 9. Datos y fuentes

| Dato | Fuente |
|---|---|
| Lluvia, temperatura y humedad del suelo observadas | **NASA POWER** (API diaria, comunidad AG) |
| Pronóstico a 7 días y clima por hora | **Open-Meteo** |
| Municipios, focos de calor, salud del suelo y plan de rotación | Datos NASA FIRMS y MapBiomas procesados: `backend/data/municipios_nasa_ready.geojson` |
| Municipios de Santa Cruz (56) usados por el mapa | `frontend/public/data/santacruz.geojson` (extraído del anterior) |
| Contexto de la campaña 2023-2024 | CAO y reportes públicos |

- Si un dato no se pudo obtener, se marca como **supuesto**.
- NASA POWER tiene unos 2-3 días de retraso: los días recientes se completan con Open-Meteo.
- La caché guarda las consultas 30 minutos (histórico de la campaña: 30 días) en el navegador.

---

## 10. Enviar alertas por WhatsApp y Telegram

| Canal | Cómo funciona | Requisitos |
|---|---|---|
| **WhatsApp** | Botón en Inicio: abre WhatsApp con el mensaje ya escrito (`wa.me`); la persona elige a quién enviarlo. | Ninguno. |
| **Telegram (botón)** | Igual: abre Telegram para compartir el resumen. | Ninguno. |
| **Telegram (bot automático)** | `backend/telegram_bot.py` responde con el diagnóstico de una ubicación. | Token de @BotFather y backend encendido (sección 5.3). |
| **WhatsApp automático** | No incluido: exige la API oficial de WhatsApp Business (aprobación de Meta y costo por mensaje). | Segunda etapa. |

Ejemplo de mensaje:

```
🌱 AgroClima · Lote Norte (San Julián)
🟡 Atención: Aplicar: Lluvia inminente: posponer.
Etapa: Floración (R1–R2) (día 52)
Suelo 28 % · Lluvia 7 d 44 mm · Máx. 3 d 33 °C

🔴 Aplicar: Lluvia inminente: posponer
```

---

## 11. Estructura del proyecto

```
AgroClimaDecide/
├── .env.example               # Plantilla de variables (copiar a .env)
├── database.rules.json        # Reglas de Realtime Database
├── backend/
│   ├── main.py                # API FastAPI (opcional)
│   ├── telegram_bot.py        # Bot de Telegram (opcional)
│   ├── preparar_datos.py      # Procesamiento de datos
│   └── data/municipios_nasa_ready.geojson
└── frontend/
    ├── public/data/santacruz.geojson
    └── src/
        ├── main.tsx · App.tsx           # Entrada y navegación
        ├── AppContext.tsx               # Sesión, roles, parcelas, registro, cuentas de prueba
        ├── firebase.ts                  # Inicialización de Firebase
        ├── types.ts
        ├── data/
        │   ├── climate.ts               # NASA POWER, Open-Meteo y caché
        │   ├── rules.ts                 # Etapas, riesgos y decisiones
        │   ├── store.ts                 # Firebase + copia local
        │   └── municipios.ts            # Carga del mapa
        ├── components/                  # Iconos, logo, gráficos, KPI, compartir
        └── screens/                     # Auth, Home, Detail, MapScreen, TestCase, Profile, NewField
```

---

## 12. Publicar la app (GitHub Pages, automático)

Cada `git push` a `main` ejecuta `.github/workflows/deploy.yml`, que compila y publica en:

- Página pública (SEO): https://pericena.github.io/AgroClimaDecide/
- Aplicación (PWA): https://pericena.github.io/AgroClimaDecide/app/

**Activar cuentas reales en la versión publicada (opcional).** Sin esto, la versión publicada funciona con las cuentas de prueba. Para activar Firebase, en GitHub → Settings → Secrets and variables → Actions, crea un secreto por cada variable del `.env` (`VITE_EVAL_FIREBASE_API_KEY`, etc.) y vuelve a ejecutar el workflow. Después agrega `pericena.github.io` en Firebase → Authentication → Settings → Authorized domains. Las claves web de Firebase son públicas por diseño; la seguridad la dan las reglas de la base de datos.

**Probar la versión de producción en tu PC** (PowerShell):

```powershell
cd frontend
$env:VITE_BASE = "/AgroClimaDecide/"
npm run build
npx vite preview
```

**Otra opción: Firebase Hosting** (`firebase init hosting`, carpeta pública `frontend/dist`, `firebase deploy`). En ese caso no definas `VITE_BASE`.

---

## 13. Problemas frecuentes

| Problema | Causa y solución |
|---|---|
| La app dice **"Firebase no está configurado"** | El `.env` no está en la **carpeta raíz** o tiene valores vacíos. Complétalo y reinicia `npm run dev`. |
| `auth/operation-not-allowed` | Activa Correo/contraseña o Google en Authentication (sección 4.2). |
| `auth/unauthorized-domain` | Agrega tu dominio en Authentication → Settings → Authorized domains. |
| "No se pudo sincronizar con Firebase" | Las reglas de Realtime Database no están publicadas o la URL es incorrecta. Revisa la sección 4.3. Mientras tanto se guarda en el dispositivo. |
| Se queda cargando "Consultando NASA POWER…" | Sin internet o la API tardó. Reintenta; si hubo una consulta previa, se usa la copia guardada. |
| El mapa se ve sin calles | Los mosaicos de CARTO/OpenStreetMap necesitan internet. Los municipios sí se dibujan. |
| El bot de Telegram no responde | Verifica `TELEGRAM_BOT_TOKEN` en el `.env` y que el backend esté encendido en el puerto 8000. |
| Quiero cambiar de rol en las cuentas de prueba | Perfil → Cerrar sesión → entra con otra cuenta. |
| `npm install` muestra avisos de scripts | Son avisos de seguridad de npm; no impiden que la app funcione. |

---

## 14. Límites y próximos pasos

**Qué NO hace**
- No cubre todos los cultivos ni todo el país: un cultivo (soja de verano), un municipio de referencia y tres decisiones.
- **No reemplaza al técnico agrícola**: es apoyo a la decisión.
- No inventa datos: lo que no se obtiene se marca como supuesto.
- La "explicación en lenguaje claro" se arma con plantillas y los números reales; no usa un modelo de IA generativa todavía.
- El caso 23-24 usa una fecha de siembra hipotética y toma el pronóstico como igual a lo observado: muestra **cuándo habría saltado la alerta**, no cuánto rendimiento se habría salvado.

**Validación con el sector** (pendiente antes de defender)
Las cifras muestran pérdidas por clima, pero no prueban por sí solas que falte información integrada. Conviene entrevistar a un productor, un técnico de cooperativa y a Anapo/CAO:
- ¿Cómo deciden hoy cuándo sembrar o aplicar?
- ¿Qué datos usan?
- ¿Qué decisión les gustaría tener más clara?
- ¿Les serviría una alerta como esta?

**Próximos pasos**
- Ajustar umbrales con un agrónomo.
- Ampliar a maíz, sorgo y trigo, y a más municipios.
- Incorporar ganadería (pasturas y carga animal).
- Avisos automáticos diarios por Telegram.
- Redacción de las explicaciones con IA (por ejemplo, Claude).
- Registro de cada campaña para aprender de lo ocurrido.
