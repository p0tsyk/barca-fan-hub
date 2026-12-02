# Практическое занятие №18. Деплой приложения на выбранный хостинг

## 1. Задание

Выполнить репетицию деплоя: развернуть проект на своём компьютере так, как он работал бы на сервере — продакшен-сборка, контейнеры Docker, nginx, HTTPS, локальное доменное имя, переменные окружения. Проект доступен только с этого компьютера и **не публикуется** в сети Интернет (требование 152-ФЗ: данные пользователей учебного проекта не должны становиться доступными посторонним).

## 2. Архитектура развёрнутого проекта

```mermaid
flowchart LR
    A[Браузер пользователя] -- https://barca-fan-hub.localhost --> B[nginx :80/:443]
    B -- location / --> C[frontend :80<br/>nginx + статическая сборка React/Vite]
    B -- location /api/ --> D[backend :5000<br/>Gunicorn + Flask]
    D -- DATABASE_URL --> E[(Supabase PostgreSQL<br/>облачная БД)]
```

nginx — единственная точка входа и единственный сервис, у которого порты опубликованы на хост. Остальные сервисы доступны только внутри сети Docker Compose по именам `frontend` и `backend`. Отдельного сервиса базы данных нет: Supabase — облачная БД, бэкенд подключается к ней по сети.

### Таблица сервисов

| Сервис | Технология | Внутренний порт | Продакшен-сервер |
|---|---|---|---|
| frontend | React 18 + Vite (CSR), статическая сборка в `dist` | 80 | nginx (`nginx:1.27-alpine`) |
| backend | Flask + SQLAlchemy | 5000 | Gunicorn (2 worker'а) |
| nginx | обратный прокси, HTTPS, единая точка входа | 80, 443 | nginx:1.27-alpine |
| База данных | Supabase PostgreSQL | — | облачный сервис, отдельного контейнера нет |

Соответствие серверов разработки и продакшена:
- Flask: `python run.py` → `gunicorn --bind 0.0.0.0:5000 --workers 2 app:create_app()`;
- React/Vite: `npm run dev` → `npm run build`, готовые файлы отдаёт nginx (в конфигурации фронтенда есть `try_files $uri $uri/ /index.html` для переходов React Router);
- в `backend/app/__init__.py` подключён `ProxyFix` (`x_for=1, x_proto=1, x_host=1, x_prefix=1`) — бэкенд корректно читает `X-Forwarded-*` от nginx.

## 3. Переменные окружения и секреты

Только имена, без значений:

| Имя | Где используется | Тип |
|---|---|---|
| `DATABASE_URL` | backend, подключение к Supabase | секрет, переменная этапа запуска |
| `SECRET_KEY` | backend, подпись JWT | секрет, переменная этапа запуска |
| `FOOTBALL_DATA_KEY` | backend, синхронизация матчей | секрет, переменная этапа запуска |

Значения хранятся в `backend/.env` (файл в `.gitignore`) и в секретах репозитория GitHub. Секреты не попадают ни в репозиторий, ни в Docker-образ: в `deploy/docker-compose.yml` они передаются в контейнер через `environment` при запуске.

Переменных этапа сборки (`VITE_*`) проект не требует: все запросы к API в frontend идут по относительному адресу `/api`, поэтому дополнительных секретов в браузерном коде нет. В Dockerfile фронтенда для единообразия объявлен `ARG VITE_API_URL=/api`, который передаётся из CI/compose.

Сертификаты и закрытые ключи лежат в `deploy/certs/` и исключены через `deploy/.gitignore`.

## 4. Команды запуска и остановки

Из корня репозитория:

```powershell
docker compose --env-file backend/.env -f deploy/docker-compose.yml up --build -d
docker compose --env-file backend/.env -f deploy/docker-compose.yml ps
docker compose --env-file backend/.env -f deploy/docker-compose.yml logs backend
docker compose --env-file backend/.env -f deploy/docker-compose.yml down
```

Локальный сертификат выпущен заранее (один раз, от имени администратора):

```powershell
winget install --id FiloSottile.mkcert
mkcert -install
cd deploy\certs
mkcert -cert-file barca-fan-hub.localhost.pem -key-file barca-fan-hub.localhost-key.pem barca-fan-hub.localhost
```

Домен `*.localhost` зарезервирован RFC 6761 и направляется браузером на сам компьютер, регистрировать его не нужно. Имя совпадает в трёх местах: `mkcert`, `server_name` в `deploy/nginx/nginx.conf` и путях `ssl_certificate*`.

## 5. Подтверждение работоспособности

### Состояние контейнеров

![docker compose ps](screenshots/docker-compose-ps.jpeg)

Все три сервиса в состоянии `Up`.

### Сайт по HTTPS

![Страница проекта](screenshots/site-home.jpeg)

![Проверка HTTPS](screenshots/https-check.jpeg)

- `http://barca-fan-hub.localhost/` → `301` → `https://barca-fan-hub.localhost/`;
- сертификат mkcert доверенный, SAN: `barca-fan-hub.localhost`, срок 2026-12-01 — 2029-03-01;
- браузер открывает страницу без предупреждений о сертификате. Примечание: Chrome не показывает значок замка для адресов `*.localhost`, поэтому вместо снимка адресной строки приведена проверка сертификата и заголовков ответа.

### Запросы к API и заголовки ответа

![Network: /api/posts](screenshots/network-api-headers.jpeg)

Запрос `GET /api/posts` возвращает `200 OK`; в ответе присутствует `X-Robots-Tag: noindex, nofollow`, ответ сжат gzip. Заголовки `Host`, `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Forwarded-Host` передаются бэкенду nginx (их читает `ProxyFix`).

### Открытые порты

![Порты контейнеров](screenshots/container-ports.jpeg)

Снаружи доступны только `127.0.0.1:80` и `127.0.0.1:443` nginx. У `frontend` и `backend` ключа `ports` нет.

### Непрерывная интеграция

`.github/workflows/build.yml` запускается при `push` и `pull_request` в `main`, а также вручную (`workflow_dispatch`). Job `test` проверяет зависимости Python; job `build` собирает оба Docker-образа (бэкенд из корневого `Dockerfile`, фронтенд из `frontend/Dockerfile` с `--build-arg VITE_API_URL=/api`); job `publish` при push в `main` публикует оба образа в GHCR с тегами `backend-latest` / `frontend-latest` и тегами хэша коммита. Публикация образов — расширение обязательной части; автоматическая доставка на сервер (CD) в данной работе не выполнялась.

## 6. Возникшие ошибки и способы устранения

| Ошибка | Причина | Способ устранения |
|---|---|---|
| `docker info` — `failed to connect to the docker API ... npipe` | Docker Desktop был не запущен | Запущен Docker Desktop, демон стал доступен |
| Сборка Compose не нашла бы `Dockerfile` | Файлы назывались `dockerfile` (строчными буквами), а Docker ищет `Dockerfile` | Переименованы в `backend/Dockerfile` и `frontend/Dockerfile` |
| Корневой `Dockerfile` запускал `python run.py` | Образ в GHCR собирался с сервером разработки | CMD заменён на Gunicorn, добавлены `PYTHONDONTWRITEBYTECODE`, `USER appuser`, кэш слоёв |
| Workflow собирал только образ бэкенда | Не проверялась сборка фронтенда | Добавлены job `build` для обоих образов и `workflow_dispatch`, публикация разделена на два образа |
| Попытка снять скриншот всего экрана содержала сторонние окна | Системный захват экрана перехватил другие приложения | Снимок удалён; использованы снимки страницы браузера и рендер вывода команд (без личных данных) |
| `/.well-known/appspecific/com.chrome.devtools.json` → 404 в логах | Служебный запрос инструментов разработчика Chrome | Не исправлялось: на работу приложения не влияет |

## 7. Что нужно изменить, чтобы опубликовать проект на реальном сервере

1. Арендовать сервер или облачный хостинг и настроить публичный DNS (A-запись на реальный домен).
2. Заменить локальный `mkcert`-сертификат на публичный (Let's Encrypt + Certbot с автообновлением).
3. Перенести секреты из локального `backend/.env` в защищённое хранилище сервера/vault и задать реальные значения переменных там, где они используются.
4. Переключить `localhost`-адреса на доменное имя (в конфигурации nginx и в настройках домена).
5. Настроить доставку готовых образов из GHCR на сервер (CD) и автоматический перезапуск сервисов; при необходимости — мониторинг, алерты и централизованные логи.
6. Для соответствия 152-ФЗ: использовать российского провайдера БД и российские сервисы аутентификации, либо не публиковать учебный проект с данными пользователей — как в этой работе.
