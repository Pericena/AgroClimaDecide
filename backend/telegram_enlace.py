"""Enlace de Telegram: el usuario vincula su chat con un código y la app puede enviarle alertas.

Cómo funciona (Telegram no permite escribir a un @usuario o teléfono sin que la persona inicie el chat):
1. La app genera un código secreto para el usuario y abre https://t.me/<bot>?start=<código>.
2. El usuario toca "Iniciar" en Telegram; el bot (telegram_bot.py) guarda chat_id <-> código.
3. La app envía alertas con POST /api/telegram/enviar usando ese código.
"""
import json
import os
import re
import time
from collections import defaultdict, deque
from pathlib import Path

import requests
from dotenv import load_dotenv
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT.parent / ".env")
load_dotenv(ROOT / ".env")

ARCHIVO = ROOT / "data" / "suscripciones.json"
CODIGO = re.compile(r"^[A-Za-z0-9_-]{8,40}$")
router = APIRouter(prefix="/api/telegram", tags=["Telegram"])


def _token() -> str | None:
    return os.getenv("TELEGRAM_BOT_TOKEN") or None


def leer() -> dict:
    try:
        return json.loads(ARCHIVO.read_text(encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


def guardar(datos: dict) -> None:
    ARCHIVO.parent.mkdir(exist_ok=True)
    tmp = ARCHIVO.with_suffix(".tmp")
    tmp.write_text(json.dumps(datos, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(ARCHIVO)


def vincular(codigo: str, chat_id: int, usuario: str | None) -> bool:
    if not CODIGO.match(codigo):
        return False
    datos = leer()
    datos[codigo] = {"chat_id": chat_id, "usuario": usuario, "vinculado": int(time.time())}
    guardar(datos)
    return True


def enviar(chat_id: int, texto: str) -> bool:
    tok = _token()
    if not tok:
        return False
    r = requests.post(f"https://api.telegram.org/bot{tok}/sendMessage", json={"chat_id": chat_id, "text": texto}, timeout=10)
    return r.status_code == 200


_hits: dict[str, deque] = defaultdict(deque)


class EnviarIn(BaseModel):
    codigo: str
    texto: str = Field(min_length=1, max_length=1500)


@router.get("/config")
def config():
    tok = _token()
    nombre = os.getenv("TELEGRAM_BOT_USERNAME") or None
    if tok and not nombre:
        try:
            nombre = requests.get(f"https://api.telegram.org/bot{tok}/getMe", timeout=8).json()["result"]["username"]
        except Exception:  # noqa: BLE001
            nombre = None
    return {"activo": bool(tok), "bot": nombre}


@router.get("/estado")
def estado(codigo: str):
    if not CODIGO.match(codigo):
        raise HTTPException(400, "Código no válido.")
    s = leer().get(codigo)
    return {"vinculado": bool(s), "usuario": (s or {}).get("usuario")}


@router.post("/enviar")
def enviar_alerta(datos: EnviarIn, request: Request):
    if not CODIGO.match(datos.codigo):
        raise HTTPException(400, "Código no válido.")
    ip = request.client.host if request.client else "?"
    q = _hits[ip]
    ahora = time.time()
    while q and ahora - q[0] > 60:
        q.popleft()
    if len(q) >= 6:
        raise HTTPException(429, "Demasiados envíos. Espera un minuto.")
    q.append(ahora)
    s = leer().get(datos.codigo)
    if not s:
        raise HTTPException(404, "Aún no vinculaste Telegram. Toca 'Conectar con el bot' y pulsa Iniciar.")
    if not enviar(s["chat_id"], datos.texto):
        raise HTTPException(502, "No se pudo enviar el mensaje por Telegram.")
    return {"enviado": True}
