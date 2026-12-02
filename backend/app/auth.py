import base64
from functools import wraps
import hashlib
import hmac
import json
import secrets
import time

from flask import Blueprint, current_app, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from .extensions import db
from .models import User

auth = Blueprint("auth", __name__)

TOKEN_TTL = 24 * 60 * 60  # 24 часа


def _b64encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _b64decode(value: str) -> bytes:
    return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def _secret() -> bytes:
    return str(current_app.config["SECRET_KEY"]).encode("utf-8")


def _sign(segment: str) -> str:
    """Подпись HS256 по правилам JWT."""
    return _b64encode(hmac.new(_secret(), segment.encode("ascii"), hashlib.sha256).digest())


def _issue_token(user) -> str:
    """Собственная реализация JWT (HS256), без состояния на сервере."""
    header = _b64encode(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    payload = _b64encode(json.dumps({
        "sub": user.id,
        "username": user.username,
        "iat": int(time.time()),
        "exp": int(time.time()) + TOKEN_TTL,
    }, separators=(",", ":")).encode())
    segment = f"{header}.{payload}"
    return f"{segment}.{_sign(segment)}"


def _parse_token(token: str):
    """Проверяет подпись и срок действия; возвращает payload или None."""
    try:
        header, payload, signature = token.split(".")
        segment = f"{header}.{payload}"
        if not hmac.compare_digest(signature, _sign(segment)):
            return None
        data = json.loads(_b64decode(payload))
        if int(data.get("exp", 0)) < time.time():
            return None
        return data
    except (ValueError, KeyError, TypeError):
        return None


@auth.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    username = (data.get("username") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    if not username or not email or len(password) < 6:
        return jsonify({"error": "Нужны username, email и пароль от 6 символов"}), 400
    if User.query.filter((User.email == email) | (User.username == username)).first():
        return jsonify({"error": "Такой пользователь уже есть"}), 409
    user = User(username=username, email=email,
                password_hash=generate_password_hash(password))
    db.session.add(user)
    db.session.commit()
    return jsonify({"id": user.id, "username": user.username}), 201


@auth.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    user = User.query.filter_by(email=email).first()
    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Неверный email или пароль"}), 401
    token = _issue_token(user)
    return jsonify({"token": token, "username": user.username})


def require_auth(fn):
    """Декоратор для закрытых эндпоинтов: ждёт Authorization: Bearer <JWT>."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        if not header.startswith("Bearer "):
            return jsonify({"error": "Нужен токен"}), 401
        payload = _parse_token(header[7:])
        if payload is None:
            return jsonify({"error": "Токен недействителен. Войдите заново"}), 401
        request.user_id = payload["sub"]
        request.username = payload["username"]
        return fn(*args, **kwargs)
    return wrapper
