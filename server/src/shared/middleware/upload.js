// ═══════════════════════════════════════════════════════════════════
// TODO(день 2): НАСТРОЙ MULTER ДЛЯ ЗАГРУЗКИ ФОТО КОМНАТ
// Сейчас заглушка: multipart-тело не разбирается, req.file = undefined,
// поэтому тесты "фото" в stage1 красные.

import multer from "multer";
import { randomUUID } from "node:crypto";
import { config } from "../config.js";
import { AppError } from "../errors.js";

const map = {
  "image/png": ".png",
  "image/webp": ".webp",
  "image/jpeg": ".jpg",
};
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, config.uploadDir),
  filename: (req, file, cb) => {
    cb(null, randomUUID() + map[file.mimetype]);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype in map) {
      cb(null, true);
    } else {
      cb(new AppError(400, "VALIDATION", "Недопустимый тип файла"));
    }
  },
  limits: { fileSize: config.maxPhotoMb * 1024 * 1024 },
});

export const uploadRoomPhoto = upload.single("photo");
