# JWT-аутентификация в barça fan hub

Реализация задания из лекции «JWT-авторизация в FastAPI» (слайд 29) на стеке проекта — **Flask + SQLAlchemy + PyJWT**. Коды лекции адаптированы под Flask: эндпоинты принимают JSON вместо `OAuth2PasswordRequestForm`, зависимость `get_current_user` оформлена декоратором, хеширование паролей осталось на `werkzeug.security` (совместимо с уже существующими хешами в БД).

## Соответствие заданию

| Пункт задания | Где реализовано |
|---|---|
| 1. Модель User с хешем пароля и ролью, миграция | `app/models.py` (`password_hash`, `role`, `is_active`), `migrations/versions/0001_jwt_auth.py` |
| 2. `/auth/register` и `/auth/login` | `app/auth.py` → `POST /api/auth/register`, `POST /api/auth/login` |
| 3. `get_current_user`, защита эндпоинтов | `get_current_user` в `app/auth.py`, все закрытые роуты в `app/routes.py`; `require_role("admin")` и пример `GET /api/users` |
| 4. Фронтенд хранит токен и шлёт Authorization | `frontend/src/auth.tsx`: `saveTokens`, `authFetch` (Bearer + авто-refresh при 401) |
| 5. ★ Refresh-токен и выход | `POST /api/auth/refresh` (ротация), `POST /api/auth/logout` (отзыв), таблица `refresh_tokens` с хешами |

## Эндпоинты

| Метод | Путь | Что делает |
|---|---|---|
| POST | `/api/auth/register` | Создаёт пользователя (`username`, `email`, `password` ≥ 6 символов) |
| POST | `/api/auth/login` | Возвращает `access_token`, `refresh_token`, `token_type`, `username`, `role` |
| POST | `/api/auth/refresh` | Принимает `refresh_token`, отзывает старый и выдаёт новую пару |
| POST | `/api/auth/logout` | Отзывает refresh-токен на сервере (идемпотентно) |
| GET | `/api/auth/me` | Данные текущего пользователя (нужен access-токен) |
| GET | `/api/users` | Только для роли `admin` (иначе 403) |

Все закрытые эндпоинты ожидают `Authorization: Bearer <access_token>`. Ошибки: **401** — не знаем, кто вы (нет/просрочен/подделан токен), **403** — нет прав.

## Устройство токенов

- **Access**: `sub` строкой, `username`, `role`, `iat`, `exp` (30 мин по умолчанию), `type: "access"`, `jti`. Живёт в каждом запросе; сервер ничего не хранит.
- **Refresh**: `sub`, `iat`, `exp` (14 дней), `type: "refresh"`, `jti`. Отправляется только в `/auth/refresh`; в БД хранится только SHA-256 хеш, при использовании токен отзывается (ротация).
- Проверка: `jwt.decode(..., algorithms=["HS256"], options={"require": ["exp", "sub", "type"]})`; подмена payload без ключа даёт `InvalidSignatureError` → 401.
- Пароли хешируются (`werkzeug.security.generate_password_hash`, scrypt); в payload нет паролей и личных данных.

## Конфигурация

Переменные в `backend/.env` (файл в `.gitignore`):

```
DATABASE_URL=...
SECRET_KEY=<32+ случайных байт, например openssl rand -hex 32>
ACCESS_TOKEN_EXPIRE_MINUTES=30
REFRESH_TOKEN_EXPIRE_DAYS=14
```

Смена `SECRET_KEY` мгновенно делает недействительными все выданные токены (аварийный «выход для всех»).

## Миграция и тесты

```bash
cd backend
alembic upgrade head                      # добавляет is_active и создаёт refresh_tokens
python -m unittest discover -s tests -v   # 6 тестов JWT
```

Для свежей БД `create_app()` дополнительно вызывает `db.create_all()`, поэтому приложение поднимается и без миграции; миграция нужна для уже существующей БД.

Тесты проверяют: логин и `/me`, структуру payload и подделку токена, истёкший токен, защиту эндпоинтов, ротацию/отзыв refresh, проверку ролей (403) и деактивацию пользователя.

## Замечание по безопасности

`localStorage` выбран для учебного проекта (просто и наглядно). В продакшене access-токен лучше держать в памяти, а refresh — в `httpOnly` + `Secure` + `SameSite` cookie, и только по HTTPS.
