# ARCHITECTURE.md - как устроен ITBook

Тут про то, из чего состоит проект: как слои общаются между собой, какая
схема у базы, какой контракт у bookings API и в каком порядке работает
создание брони. Это одновременно глава 2 отчёта и план на день 4.

## 1. Схема модулей

Проект - модульный монолит: один процесс Express, а модули - это папки
с чёткими границами. Каждый модуль разложен на три файла, и у каждого свой
строго один уровень ответственности.

```
      клиент (curl / React)
             │  HTTP + JSON
             ▼
┌─────────────────────────────────────────────────┐
│ app.js                                          │
│ cors → express.json → morgan → статика          │
│ /uploads → роутеры → 404 → errorHandler         │
└─────────────────────────────────────────────────┘
             │
   ┌─────────┼───────────┐
   ▼         ▼           ▼
 auth      rooms      bookings
 routes    routes     routes      ← HTTP: метод, путь, middleware, статус
   │         │           │
   ▼         ▼           ▼
 service   service    service     ← правила: валидация, права, AppError
   │         │           │
   ▼         ▼           ▼
  repo      repo       repo       ← SQL: только $1, $2 (без конкатенации)
   └─────────┴───────────┘
             │
             ▼
      shared/db.js (пул соединений) → PostgreSQL
```

Плюс есть общий слой `shared/`, который используют все модули:

| Файл | Зачем |
|---|---|
| `shared/config.js` | читает `.env` один раз, остальной код берёт настройки только отсюда |
| `shared/db.js` | пул соединений и `query()` - переиспользуем соединения, не открываем новое на каждый запрос |
| `shared/errors.js` | `AppError` + `errorHandler` - любая ошибка превращается в JSON `{error:{code,message}}` |
| `shared/migrate.js` | применяет миграции по порядку и помнит применённые в `_migrations` |
| `shared/middleware/auth.js` | `requireAuth` (проверяет JWT, кладёт `req.user`) и `requireRole` (пускает только нужную роль) |
| `shared/middleware/upload.js` | multer для фото: storage, fileFilter, лимит размера |

Правило трёх файлов, чтобы не было каши:

| Слой | Что делает | Чего не делает |
|---|---|---|
| `routes.js` | принимает HTTP: метод, путь, middleware, ставит статус | не считает бизнес-правила, не пишет SQL |
| `service.js` | валидирует, проверяет права и правила, кидает `AppError` | не трогает `req`/`res`, не пишет SQL |
| `repo.js` | выполняет SQL с параметрами `$1, $2` | не решает, можно ли операцию делать |

Почему так: если SQL размазан по routes, то через месяц никто не поймёт,
где что меняется. А когда у слоя одна задача - можно менять запрос в repo,
не трогая HTTP, и тестировать правила в service, не поднимая сервер.
Ошибки тоже в одном месте: service только `throw new AppError(...)`,
а `errorHandler` в конце цепочки уже сам решает, какой код и JSON отдать.

### Модули и их ручки

| Модуль | Ручки | Кто может |
|---|---|---|
| `auth` | POST /api/auth/register, POST /api/auth/login, GET /api/auth/me | все / все / авторизованные |
| `rooms` | GET /api/rooms, GET /api/rooms/:id | авторизованные |
| `rooms` | POST /api/rooms, PATCH /api/rooms/:id, DELETE /api/rooms/:id, POST /api/rooms/:id/photo | admin |
| `bookings` | GET /api/rooms/:id/slots, POST /api/bookings, GET /api/bookings/my, POST /api/bookings/:id/cancel | авторизованные |
| `bookings` | GET /api/bookings | admin |

Нюанс с маршрутизацией: сетка слотов `/api/rooms/:id/slots` живёт
в bookings-роутере, потому что это проекция броней, а не свойств комнаты.
Конфликта с rooms нет: rooms знает только `/rooms` и `/rooms/:id`, а путь
`/rooms/:id/slots` состоит из трёх сегментов, поэтому `/:id` его не
перехватывает. Express идёт по порядку подключения: сначала
`app.use('/api/rooms', roomsRouter)`, потом `app.use('/api', bookingsRouter)`.

## 2. ER-диаграмма

Три таблицы: `users`, `rooms`, `bookings`. Пользователь делает много броней,
комната имеет много броней, а каждая бронь ссылается ровно на одного
пользователя и одну комнату.

Код ниже можно вставить на dbdiagram.io и получить картинку для отчёта:

```dbml
Table users {
  id integer [pk, increment]
  email text [unique, not null]
  password_hash text [not null]
  name text [not null]
  role text [not null, default: 'user', note: "'user' | 'admin'"]
  created_at timestamptz [not null, default: `now()`]
}

Table rooms {
  id integer [pk, increment]
  name text [unique, not null]
  capacity integer [not null, note: 'больше 0']
  floor integer [not null, default: 1]
  description text [not null, default: '']
  photo_path text
  is_active boolean [not null, default: true]
  created_at timestamptz [not null, default: `now()`]
}

Table bookings {
  id integer [pk, increment]
  user_id integer [not null, ref: > users.id]
  room_id integer [not null, ref: > rooms.id]
  booking_date date [not null]
  slot smallint [not null, note: '8..19']
  status text [not null, default: 'active', note: "'active' | 'cancelled'"]
  purpose text [not null, default: '']
  created_at timestamptz [not null, default: `now()`]

  indexes {
    (room_id, booking_date, slot) [unique, name: 'uq_active_slot']
  }
}

// ВАЖНО: в реальной миграции индекс uq_active_slot не обычный, а частичный:
// CREATE UNIQUE INDEX uq_active_slot
//   ON bookings (room_id, booking_date, slot)
//   WHERE status = 'active';
// dbdiagram частичный индекс отрисовать не умеет, поэтому здесь он записан
// как unique, а условие WHERE дописано текстом.
```

Что из этого важно понимать:

- **users.email UNIQUE** - нельзя зарегистрировать два аккаунта на один email.
- **rooms.name UNIQUE** - две комнаты с одинаковым названием не создать.
- **bookings.user_id и room_id - внешние ключи.** Нельзя создать бронь
  на несуществующего пользователя или удалить комнату, на которую есть брони.
- **slot CHECK 8..19** - даже если сервис пропустит 25-й слот, база не даст.
- **status CHECK active/cancelled** - третьего статуса не будет.
- **uq_active_slot - главный механизм.** Один активный слот в одной комнате
  на одну дату = одна бронь. Причём отменённые брони индекс не задевает,
  потому что он частичный (`WHERE status = 'active'`), поэтому после отмены
  слот снова можно бронировать.

Почему одной проверки в коде мало: два запроса могут одновременно пройти
проверку "слот свободен" и оба дойти до INSERT. Проверка в коде выполнится
до вставки и ничего не заметит. А индекс в базе отклонит второй INSERT,
pg вернёт ошибку `23505`, и сервис превратит её в 409. Это и есть защита
от гонки.

## 3. Контракт bookings API

Базовый URL - `http://localhost:3000`. Все ручки, кроме логина/регистрации,
требуют заголовок `Authorization: Bearer <token>`.

Ошибки везде в одном формате:

```json
{ "error": { "code": "SLOT_TAKEN", "message": "Слот уже занят" } }
```

Коды, которые встречаются:

| Код | code | Когда |
|---|---|---|
| 400 | VALIDATION | кривые данные, дата вне окна, прошлый слот, повторная отмена |
| 401 | UNAUTHORIZED | нет токена / токен невалиден |
| 403 | FORBIDDEN | не та роль или чужая бронь |
| 404 | NOT_FOUND | комнаты или брони нет |
| 409 | SLOT_TAKEN | слот уже занят (в том числе при гонке) |
| 501 | NOT_IMPLEMENTED | заглушки шаблона, к дню 4 исчезнут |

### GET /api/rooms/:id/slots?date=YYYY-MM-DD

Сетка на день: ровно 12 элементов, с 8 до 19, каждый час.

- доступ: любой авторизованный;
- `date` обязательна, формат `YYYY-MM-DD`, окно сегодня … +14 дней;
- ответ 200:

```json
[
  { "slot": 8, "label": "08:00-09:00", "status": "free", "isMine": false },
  { "slot": 9, "label": "09:00-10:00", "status": "busy", "isMine": true }
]
```

`status` - `free` или `busy`, `isMine` - моя ли это бронь (удобно клиенту,
чтобы подсветить свой слот). Тире в `label` короткое, как в контракте.

Ошибки: 400 - дата не того формата или вне окна; 404 - комнаты нет или она
удалена; 401 - нет токена.

### POST /api/bookings

Тело:

```json
{ "roomId": 1, "date": "2026-12-12", "slot": 10, "purpose": "созвон" }
```

- доступ: любой авторизованный;
- `purpose` необязательный, до 200 символов;
- ответ 201 - созданная бронь:

```json
{
  "id": 15,
  "userId": 2,
  "roomId": 1,
  "date": "2026-12-12",
  "slot": 10,
  "status": "active",
  "purpose": "созвон",
  "createdAt": "2026-12-11T09:30:00.000Z"
}
```

Ошибки: 400 - невалидные поля, дата вне окна, слот уже начался (если это
сегодня); 404 - комнаты нет или она удалена; 409 - слот занят.

### GET /api/bookings/my?status=active|cancelled

Мои брони, отсортированы по дате и слоту. Если `status` не передан - все.
В каждой брони есть ещё `roomName`, чтобы не ходить за ним отдельно.

- доступ: авторизованный;
- ответ 200 - массив броней;
- ошибка 400 - `status` не `active` и не `cancelled`.

### POST /api/bookings/:id/cancel

Отмена брони. Это не удаление, а `status = 'cancelled'`, поэтому история
остаётся, а слот освобождается.

- доступ: владелец брони или admin (иначе 403);
- ответ 200 - та же бронь, но `status: "cancelled"`;
- ошибки: 400 - кривой id или бронь уже отменена; 403 - чужая бронь;
  404 - брони нет.

### GET /api/bookings?date=&roomId=

Админский список всех броней с `userName` и `roomName`.

- доступ: только admin (иначе 401 без токена / 403 с токеном user);
- фильтры `date` и `roomId` необязательны;
- ответ 200 - массив броней;
- ошибка 400 - фильтры не того формата.

## 4. Алгоритм create - что делает сервис по шагам

Это то, что я реализую в день 4. Порядок проверок важен, его проверяют
тесты stage3. Псевдокод:

```
create(user, body):
  1. ВАЛИДАЦИЯ (любая ошибка → 400 VALIDATION)
       roomId  = asInt(body.roomId, {min: 1})
       date    = строка YYYY-MM-DD и это реальная дата
       slot    = asInt(body.slot, {min: 8, max: 19})
       purpose = необязательный текст, максимум 200 символов

  2. ОКНО ДАТ
       today = сегодня по локальному времени сервера
       если date < today или date > today + 14 дней → 400

  3. ПРОШЛЫЙ СЛОТ
       если date == today и slot <= текущий час → 400
       ("Слот уже начался или прошёл")

  4. КОМНАТА
       roomsRepo.findById(roomId)
       нет комнаты или !isActive → 404 NOT_FOUND

  5. ПРЕДВАРИТЕЛЬНАЯ ПРОВЕРКА ЗАНЯТОСТИ
       если repo.existsActive(roomId, date, slot) → 409 SLOT_TAKEN
       (это для понятного сообщения, гарантию даёт шаг 6)

  6. INSERT В try/catch
       try:
         return repo.insert({ userId: user.id, roomId, date, slot, purpose })
         → 201, объект брони
       catch err:
         если err.code == '23505' → 409 SLOT_TAKEN
         иначе пробрасываем err дальше (станет 500)

  7. СЛУЖЕБНОЕ
       в service никаких res.json - только return и throw
```

Почему шаг 5 и шаг 6 - это не дублирование. Шаг 5 нужен, чтобы человек
получил понятную ошибку "слот занят", а не 500. Но он не спасает от гонки:
два запроса одновременно прочитают "свободно". Настоящая гарантия - уникальный
индекс в базе на шаге 6. Второй INSERT получит `23505`, и сервис честно
вернёт 409. Поэтому ловим ошибку, а не надеемся только на проверку.

Ещё два момента по реализации, чтобы не наступить на грабли:

- **сегодняшняя дата** собирается через `getFullYear` / `getMonth + 1` /
  `getDate` с `padStart(2, '0')`. `toISOString()` брать нельзя: он даёт UTC,
  и в нашем часовом поясе дата может съехать на день.
- **сравнение дат** строковое, `'2026-12-12' < '2026-12-13'` работает
  лексикографически, потому что формат фиксированный. Парсить в `Date`
  для сравнения не обязательно.

## 5. Кто что гарантирует

Чтобы на защите не путаться, что проверяется где:

| Что | Где гарантировано |
|---|---|
| формат полей, диапазон слота, окно дат | service (валидация), ответ 400 |
| права: роль, владелец брони | middleware `requireRole` + service (владелец), 401/403 |
| один активный слот - одна бронь | частичный уникальный индекс в БД, `23505` → 409 |
| существование пользователя и комнаты у брони | внешние ключи (FK) |
| `slot` 8..19 и `status` active/cancelled | CHECK-ограничения в БД |
| консистентность ответов об ошибках | `errorHandler` в конце цепочки |

Так и получается: код отвечает за понятные ошибки и правила, а база - за
целостность данных, которую код в принципе не может гарантировать
при одновременных запросах.
