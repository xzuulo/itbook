# OPERATION.md - эксплуатация ITBook

Тут всё, что нужно чтобы поднять систему с нуля, запустить, остановить,
посмотреть логи, сделать бэкап и понять, что делать если что-то не работает.

## 1. Что нужно на машине

| Компонент | Версия | Зачем |
|---|---|---|
| ОС | Ubuntu 22.04 / 24.04 (или Windows 10/11 + Docker Desktop с WSL2) | на ней всё и крутится |
| Docker | актуальный, из репозитория Ubuntu | контейнеры для сервера и базы |
| Docker Compose | v2 (`docker compose ...`) | поднять всё одной командой |
| git | любая свежая | забрать проект и обновления |

Node.js и PostgreSQL ставить руками не нужно: они уже внутри контейнеров.

Порты, которые нужны:

| Порт | Что там | Откуда |
|---|---|---|
| 3000 | HTTP API (Express) | снаружи, `http://localhost:3000` |
| 5433 | PostgreSQL | снаружи, на хосте; внутри docker-сети база на 5432 |

Важно: внутри `docker-compose.yml` база проброшена как `5433:5432`, поэтому
если подключаться к ней с хоста (psql, DBeaver), порт указывается **5433**.
Сам сервер к базе ходит по внутреннему имени `db:5432`, его порт менять не надо.

## 2. Установка с нуля

Быстрый вариант (Ubuntu, чистая машина):

```bash
git clone <репозиторий> && cd itbook
bash scripts/provision.sh
```

Скрипт сам ставит git, docker, compose, поднимает службу docker, добавляет
пользователя в группу docker, копирует `.env.example` в `.env`, собирает
контейнеры и в конце ждёт `http://localhost:3000/api/health`. Повторный
запуск ничего не ломает.

Если ставить руками (или Windows):

```bash
cp .env.example .env
# в .env заполнить значения (см. пункт 3)
docker compose up -d --build
curl http://localhost:3000/api/health        # {"status":"ok"}
```

При первом старте контейнер базы создаёт пользователя и базу из `.env`,
сервер сам применяет миграции (`npm run migrate`) и заливает seed
(`npm run seed`): админа, демо-юзера и 8 комнат.

## 3. Настройки (.env)

Все настройки лежат в `.env` в корне проекта. Он в `.gitignore`, в репозиторий
не попадает. Основное:

| Переменная | Что значит | Значение по умолчанию |
|---|---|---|
| `PORT` | порт сервера | `3000` |
| `DATABASE_URL` | строка подключения к базе | `postgres://itbook:itbook@db:5432/itbook` |
| `JWT_SECRET` | секрет для подписи токенов | сгенерировать случайный |
| `JWT_EXPIRES` | сколько живёт токен | `7d` |
| `UPLOAD_DIR` | куда складывать фото | `uploads` |
| `MAX_PHOTO_MB` | максимальный размер фото | `2` |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | учётки и имя базы для контейнера PostgreSQL | `itbook` / `itbook` / `itbook` |

`POSTGRES_*` действуют только при **первом** создании базы. Если база уже
создана (volume `itbook_pgdata`), новые значения на неё не влияют: надо либо
подключаться старыми учётками, либо пересоздать базу (пункт 8).

## 4. Запуск, остановка, логи

```bash
docker compose up -d --build      # собрать и запустить
docker compose ps                 # что запущено и здоровье
docker compose logs -f server     # логи сервера (живой хвост)
docker compose logs -f db         # логи базы
docker compose stop               # остановить, данные остаются
docker compose down               # убрать контейнеры и сеть, данные остаются
docker compose down -v            # УДАЛИТЬ базу и фото (volume'ы) - осторожно
```

Проверка, что всё поднялось:

```bash
curl http://localhost:3000/api/health     # {"status":"ok"}
```

## 5. Учётные записи

Из seed после первого запуска:

| Роль | Email | Пароль |
|---|---|---|
| admin | `admin@ithub.local` | `admin123` |
| user | `user@ithub.local` | `user123` |

Новый обычный пользователь регистрируется через `POST /api/auth/register`
(или кнопкой в клиенте). Пароль в базе не хранится открытым текстом, только
bcrypt-хеш.

## 6. Резервное копирование

База (обычный SQL-дамп):

```bash
docker compose exec db pg_dump -U itbook itbook > backup.sql
```

Восстановление:

```bash
docker compose exec -T db psql -U itbook -d itbook < backup.sql
```

Фото комнат лежат в volume `uploads`. Его бэкап:

```bash
docker run --rm -v itbook_uploads:/data -v "$PWD":/backup alpine \
  tar czf /backup/uploads.tar.gz -C /data .
```

Восстановление фото - тем же tar в обратную сторону. Дамп базы и архив фото
лучше хранить вместе, иначе после восстановления будут битые ссылки на фото.

## 7. Обновление проекта

```bash
git pull
docker compose up -d --build
```

Миграции новые применятся сами при старте сервера (`npm run migrate` в
команде запуска). Сид повторно ничего не дублирует.

## 8. Типовые неисправности

**`failed to connect to the docker API` / `The system cannot find the file specified`.**
Docker Desktop не запущен. Запустить его и дождаться, пока в трее появится
«Engine running». На Ubuntu - `sudo systemctl start docker`.

**Порт 3000 уже занят.** Кто-то уже слушает порт (старый контейнер или другой
процесс). Проверить на Windows: `netstat -ano | findstr :3000`, на Linux:
`ss -tlnp | grep 3000`. Либо остановить процесс, либо поменять `PORT` в `.env`
и проброс в `docker-compose.yml`.

**Порт 5433 занят.** То же самое: скорее всего локальный PostgreSQL. Либо
остановить его, либо поменять левую часть в `ports: "5433:5432"`.

**База не готова / сервер падает при старте.** Посмотреть `docker compose logs db`.
Частая причина - неправильные `POSTGRES_*` в `.env` при уже созданном volume:
база помнит старые учётки. Если данные не нужны - `docker compose down -v` и
`docker compose up -d --build` заново.

**Образы не качаются (`failed to resolve reference ... docker.io`).** Мешает
прокси/VPN. Если системный прокси не работает - сбросить его
(`netsh winhttp reset proxy` от администратора на Windows) и перезапустить
Docker Desktop. Если прокси нужен - прописать его в Docker Desktop →
Settings → Resources → Proxies.

**Что значат коды ответов API:**

| Код | code | Когда бывает |
|---|---|---|
| 400 | `VALIDATION` | кривые поля, дата вне окна, прошлый слот, повторная отмена |
| 401 | `UNAUTHORIZED` | нет токена или он просрочен |
| 403 | `FORBIDDEN` | не хватает роли или бронь чужая |
| 404 | `NOT_FOUND` | нет комнаты или брони |
| 409 | `SLOT_TAKEN` | слот уже занят (в том числе при одновременной брони) |
| 500 | `INTERNAL` | всё остальное, смотреть логи сервера |

## 9. Проверка после установки

```bash
bash scripts/check.sh          # Linux / Git Bash на Windows
```

Скрипт прогоняет stage1-stage4 и в конце пишет, что все ворота зелёные.
Если какой-то этап красный - смотреть `server/TASK.md` по дням: красный тест
означает недоделанное задание, а не баг окружения.
