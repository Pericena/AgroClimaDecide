"""Bot de Telegram de AgroClima (escucha mensajes con long polling).

- /start <código>  : vincula este chat con la cuenta de la app para recibir alertas.
- Ubicación GPS    : diagnóstico satelital de esa parcela (usa el backend FastAPI).
- /consultar lat lon
Requiere TELEGRAM_BOT_TOKEN en .env y el backend encendido (uvicorn main:app --port 8000).
"""
import os
import time

import requests
from dotenv import load_dotenv

from telegram_enlace import ROOT, vincular

load_dotenv(ROOT.parent / ".env")
load_dotenv(ROOT / ".env")

TELEGRAM_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
if not TELEGRAM_TOKEN:
    raise SystemExit("Falta TELEGRAM_BOT_TOKEN en .env (créalo con @BotFather en Telegram).")

API_BASE = f"https://api.telegram.org/bot{TELEGRAM_TOKEN}"
BACKEND_URL = "http://127.0.0.1:8000/api/clima-vivo"


def enviar_mensaje(chat_id: int, texto: str):
    requests.post(f"{API_BASE}/sendMessage", json={"chat_id": chat_id, "text": texto}, timeout=10)


def consultar_diagnostico_parcela(lat: float, lon: float) -> str:
    try:
        resp = requests.get(f"{BACKEND_URL}?lat={lat}&lon={lon}", timeout=20).json()
    except Exception:
        return "No se pudo conectar con el servidor de AgroClima. Verifica que el backend esté encendido."

    humedad = resp["humedad_suelo_actual_pct"]
    estado_agua = "apta para sembrar" if humedad >= 55 else "suelo seco (menos de 55 %)"
    return (
        "DIAGNOSTICO SATELITAL DE TU PARCELA\n"
        f"Ubicación: {lat:.4f}, {lon:.4f}\n\n"
        f"Agua en las raíces (NASA GWETROOT): {humedad} % ({estado_agua})\n"
        f"Lluvia últimos 60 días: {resp['lluvia_60d_real_mm']} mm (normal: {resp['lluvia_60d_esperada_mm']} mm)\n"
        f"Calor máximo reciente: {resp['temp_max_reciente_c']} °C\n"
        f"Situación: {resp['fase_enso_local']}\n"
        f"Meses óptimos de siembra: {resp['ventana_optima_siembra']}\n\n"
        f"Qué hacer: {resp['recomendacion_enso']}\n\n"
        "Recuerda: evita quemar el rastrojo y usa cobertura vegetal para retener humedad. "
        "Es un apoyo a la decisión; consulta a tu técnico."
    )


def manejar(msg: dict):
    chat_id = msg.get("chat", {}).get("id")
    if not chat_id:
        return
    usuario = msg.get("from", {}).get("username")

    if "location" in msg:
        enviar_mensaje(chat_id, "Consultando los satélites de la NASA para tu parcela...")
        enviar_mensaje(chat_id, consultar_diagnostico_parcela(msg["location"]["latitude"], msg["location"]["longitude"]))
        return

    texto = (msg.get("text") or "").strip()
    if texto.startswith("/start"):
        partes = texto.split()
        if len(partes) == 2 and vincular(partes[1], chat_id, usuario):
            enviar_mensaje(chat_id, "Listo. Tu Telegram quedó conectado con AgroClima. Recibirás aquí las alertas de tus parcelas.")
        else:
            enviar_mensaje(
                chat_id,
                "Bienvenido a AgroClima.\n\nEnvíame la ubicación GPS de tu parcela (clip -> Ubicación) y te diré cómo está "
                "el agua en las raíces y qué conviene sembrar.\n\nPara recibir alertas de tus lotes, conéctame desde la app: Perfil -> Notificaciones.",
            )
    elif texto.startswith("/consultar"):
        p = texto.split()
        if len(p) == 3:
            try:
                enviar_mensaje(chat_id, consultar_diagnostico_parcela(float(p[1]), float(p[2])))
            except ValueError:
                enviar_mensaje(chat_id, "Usa: /consultar -17.70 -60.42")
        else:
            enviar_mensaje(chat_id, "Usa: /consultar -17.70 -60.42 o envía tu ubicación GPS.")


def iniciar_bot():
    print("Bot de AgroClima escuchando mensajes en Telegram...")
    offset = None
    while True:
        try:
            params = {"timeout": 30}
            if offset:
                params["offset"] = offset
            updates = requests.get(f"{API_BASE}/getUpdates", params=params, timeout=35).json()
            for item in updates.get("result", []):
                offset = item["update_id"] + 1
                manejar(item.get("message", {}))
        except Exception as e:  # noqa: BLE001
            print("Error en polling:", type(e).__name__)
            time.sleep(3)


if __name__ == "__main__":
    try:
        iniciar_bot()
    except KeyboardInterrupt:
        print("\nBot detenido.")
