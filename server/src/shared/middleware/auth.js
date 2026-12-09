import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { AppError } from "../errors.js";

// ГОТОВО. Middleware - функция (req, res, next) в цепочке обработки запроса.
// requireAuth: проверяет JWT из заголовка и кладёт пользователя в req.user.
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    throw new AppError(
      401,
      "UNAUTHORIZED",
      "Требуется токен: Authorization: Bearer <token>",
    );
  }
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.user = { id: payload.id, role: payload.role, email: payload.email };
  } catch {
    throw new AppError(401, "UNAUTHORIZED", "Токен недействителен или истёк");
  }
  next();
}

// ═══════════════════════════════════════════════════════════════════
// TODO(день 3): ЗАКРОЙ ДЫРУ В БЕЗОПАСНОСТИ
// Сейчас это ЗАГЛУШКА: пропускает ЛЮБОГО авторизованного, включая user
// на админских маршрутах. Тесты stage2 красные, пока не реализуешь.
//
// Шаги (~4 строки):
//   1. Сравни req.user.role с параметром role.
//   2. Не совпал -> next(new AppError(403, 'FORBIDDEN', 'Недостаточно прав')).
//   3. Совпал -> next().
// Потом аудит: grep -rn "requireRole" server/src - все админ-ручки закрыты?
// ═══════════════════════════════════════════════════════════════════
export const requireRole = (role) => (req, res, next) => {
  if (req.user.role === role) {
    next();
  } else {
    next(new AppError(403, "FORBIDDEN", "Недостаточно прав"));
  }
};
