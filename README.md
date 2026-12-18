# Barça Fan Hub

[![Build and Publish](https://github.com/p0tsyk/barca-fan-hub/actions/workflows/build.yml/badge.svg)](https://github.com/p0tsyk/barca-fan-hub/actions/workflows/build.yml)

Unofficial fan platform for FC Barcelona supporters (educational project). Проект не публикуется в сети Интернет: локальная репетиция деплоя доступна по адресу https://barca-fan-hub.localhost.

## Features

- News & insider feed with source reliability tiers (Tier 1–5)
- Match center: fixtures, results, squads, voting
- Squad catalog + lineup builder + community lineups
- Fan shop with cart, delivery regions and orders
- RU/EN interface and JWT authentication (access + refresh)

## Stack

- Backend: Python 3.12, Flask 3, SQLAlchemy, Gunicorn
- Database: Supabase PostgreSQL (облачная БД, отдельного сервиса `db` нет)
- Frontend: React 19, TypeScript, Vite 8, React Router 7 (CSR)
- Auth: JWT (PyJWT, HS256) в `backend/app/auth.py`: access 30 мин + refresh 14 дней с ротацией и отзывом, `get_current_user` и проверка ролей
- Deploy: Docker Compose, nginx как reverse proxy, HTTPS с локальным сертификатом mkcert
- CI/CD: GitHub Actions, образы публикуются в GitHub Container Registry

## Architecture

Браузер → nginx (единая точка входа, HTTPS) → frontend (статическая сборка React) / backend (Flask, порт 5000) → Supabase PostgreSQL.

Снаружи публикуются только порты nginx (`127.0.0.1:80` и `127.0.0.1:443`); frontend и backend доступны только внутри сети Docker Compose.

## Services

| Сервис | Технология | Внутренний порт | Продакшен-сервер |
|---|---|---|---|
| frontend | React + Vite (CSR) | 80 | nginx |
| backend | Flask | 5000 | Gunicorn (2 worker'а) |
| nginx | reverse proxy | 80, 443 | nginx:1.27-alpine |
| Database | Supabase PostgreSQL | — | облачный сервис |

## Environment variables

Только имена: `DATABASE_URL`, `SECRET_KEY`, `FOOTBALL_DATA_KEY`. Значения хранятся в секретах GitHub и локальном `.env`; в репозиторий и Docker-образы не попадают.

## CI/CD

- `Build and Publish` (`build.yml`) — проверка зависимостей, сборка обоих Docker-образов и публикация в GHCR с тегами `backend-latest` / `frontend-latest` и тегами хэша коммита; есть ручной запуск (`workflow_dispatch`).
- `News Sync` и `Matches Sync` — каждые 6 часов и вручную, обновляют новости и матчи.
- Образы: `ghcr.io/p0tsyk/barca-fan-hub:backend-latest`, `ghcr.io/p0tsyk/barca-fan-hub:frontend-latest`.

## Documentation

- [JWT-аутентификация: задание, эндпоинты, тесты](backend/README.md)
- [Отчёт по занятию 18 — деплой](deploy/README.md)
- [Отчёт по занятию 20 — SEO и аналитика](docs/audit/README.md)
- [Скриншоты и HTML-отчёты Lighthouse](docs/audit/)

## Demo

Демо-пользователь: `fan@fanhub.dev` / `fan123`.

> Unofficial fan project. Not affiliated with FC Barcelona.
