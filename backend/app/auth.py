"""JWT-аутентификация: HS256, короткий access + refresh-токен в БД.

Соответствует заданию из лекции «JWT-авторизация в FastAPI»:
  * payload: sub (строкой), role, iat, exp, type;
  * подпись HS256 секретом из .env, проверка algorithms и обязательных claims;
  * зависимость get_current_user + проверка ролей;
  * refresh-токен с ротацией и выходом из системы (отзыв в БД).
Реализовано на Flask (в проекте используется Flask, а не FastAPI).
"""
from datetime import datetime, timedelta, timezone
from functools import wraps
import hashlib
import secrets

import jwt
from flask import Blueprint, current_app, jsonify, request
from werkzeug.security import check_password_hash, generate_password_hash

from .extensions import db
from .models import RefreshToken, User

auth = Blueprint("auth", __name__)


def _cfg(name: str, default=None):
    return current_app.config.get(name, default)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _unauthorized(detail: str):
    """401 с заголовком WWW-Authenticate: Bearer — как в задании."""
    return jsonify({"error": detail}), 401, {"WWW-Authenticate": "Bearer"}


def _hash_refresh(token: str) -> str:
    """В БД храним только хеш refresh-токена, а не сам токен."""
    return hashlib.sha256(token.encode("ascii")).hexdigest()


def _encode(payload: dict) -> str:
    return jwt.encode(payload, _cfg("SECRET_KEY"), algorithm=_cfg("ALGORITHM", "HS256"))


def create_access_token(user: User) -> str:
    """Access-токен живёт 15–30 минут и уходит в каждом запросе."""
    now = _now()
    return _encode({
        "sub": str(user.id),          # PyJWT 2.10+ требует строку
        "username": user.username,
        "role": user.role,
        "type": "access",
        "iat": now,
        "exp": now + timedelta(minutes=_cfg("ACCESS_TOKEN_EXPIRE_MINUTES", 30)),
        "jti": secrets.token_urlsafe(12),
    })


def create_refresh_token(user: User) -> str:
    """Refresh-токен живёт дни, выдаётся только /auth/refresh и хранится хешем."""
    now = _now()
    expires_at = now + timedelta(days=_cfg("REFRESH_TOKEN_EXPIRE_DAYS", 14))
    token = _encode({
        "sub": str(user.id),
        "type": "refresh",
        "iat": now,
        "exp": expires_at,
        "jti": secrets.token_urlsafe(24),
    })
    db.session.add(RefreshToken(
        user_id=user.id,
        token_hash=_hash_refresh(token),
        expires_at=expires_at,
    ))
    db.session.commit()
    return token


def issue_token_pair(user: User) -> dict:
    access = create_access_token(user)
    return {
        "token": access,             # обратная совместимость со старым фронтендом
        "access_token": access,      # новый контракт
        "refresh_token": create_refresh_token(user),
        "token_type": "bearer",
        "username": user.username,
        "role": user.role,
    }


def decode_token(token: str, expected_type: str) -> dict:
    """Проверка подписи, срока и набора claims; бросает jwt.InvalidTokenError."""
    payload = jwt.decode(
        token,
        _cfg("SECRET_KEY"),
        algorithms=[_cfg("ALGORITHM", "HS256")],
        options={"require": ["exp", "sub", "type"]},
    )
    if payload.get("type") != expected_type:
        raise jwt.InvalidTokenError("Неверный тип токена")
    return payload


def _is_expired(row: RefreshToken) -> bool:
    expires_at = row.expires_at
    if expires_at.tzinfo is None:  # SQLite возвращает naive datetime
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    return expires_at < _now()


def _current_user_from_request():
    """Возвращает (user, error). Проверяет Authorization: Bearer <access>."""
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        return None, _unauthorized("Нужен токен")
    try:
        payload = decode_token(header[7:], "access")
    except jwt.ExpiredSignatureError:
        return None, _unauthorized("Срок токена истёк")
    except jwt.InvalidTokenError:
        return None, _unauthorized("Неверный токен")
    user = db.session.get(User, int(payload["sub"]))
    if user is None or not user.is_active:
        return None, _unauthorized("Пользователь не найден")
    return user, None


def get_current_user(fn):
    """Аналог зависимости get_current_user: кладёт User в request.current_user."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user, error = _current_user_from_request()
        if error is not None:
            return error
        request.current_user = user
        request.user_id = user.id        # обратная совместимость с routes.py
        request.username = user.username
        request.role = user.role
        return fn(*args, **kwargs)
    return wrapper


def require_role(*roles: str):
    """403, если роль пользователя не входит в roles.

    Используется вместе с get_current_user:
        @get_current_user
        @require_role("admin")
        def handler(): ...
    """
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            user = getattr(request, "current_user", None)
            if user is None:
                user, error = _current_user_from_request()
                if error is not None:
                    return error
                request.current_user = user
                request.user_id = user.id
                request.username = user.username
                request.role = user.role
            if user.role not in roles:
                return jsonify({"error": "Недостаточно прав"}), 403
            return fn(*args, **kwargs)
        return wrapper
    return decorator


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
                password_hash=generate_password_hash(password),
                role="user", is_active=True)
    db.session.add(user)
    db.session.commit()
    return jsonify({"id": user.id, "username": user.username, "role": user.role}), 201


@auth.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    user = User.query.filter_by(email=email).first()
    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({"error": "Неверный email или пароль"}), 401
    if not user.is_active:
        return jsonify({"error": "Пользователь деактивирован"}), 401
    return jsonify(issue_token_pair(user))


@auth.post("/refresh")
def refresh():
    """Ротация: старый refresh отзывается, выдаётся новая пара токенов."""
    data = request.get_json(silent=True) or {}
    token = data.get("refresh_token") or ""
    if not token:
        return _unauthorized("Нужен refresh-токен")
    try:
        payload = decode_token(token, "refresh")
    except jwt.InvalidTokenError:
        return _unauthorized("Неверный или истёкший refresh-токен")

    row = RefreshToken.query.filter_by(token_hash=_hash_refresh(token)).first()
    if row is None or row.revoked or _is_expired(row):
        return _unauthorized("Refresh-токен отозван")
    user = db.session.get(User, int(payload["sub"]))
    if user is None or not user.is_active:
        return _unauthorized("Пользователь не найден")

    row.revoked = True
    return jsonify(issue_token_pair(user))


@auth.post("/logout")
def logout():
    """Отзыв refresh-токена на сервере; идемпотентно для клиента."""
    data = request.get_json(silent=True) or {}
    token = data.get("refresh_token") or ""
    if token:
        row = RefreshToken.query.filter_by(token_hash=_hash_refresh(token)).first()
        if row is not None:
            row.revoked = True
            db.session.commit()
    return jsonify({"ok": True})


@auth.get("/me")
@get_current_user
def me():
    user = request.current_user
    return jsonify({"id": user.id, "username": user.username,
                    "role": user.role, "is_active": user.is_active})
