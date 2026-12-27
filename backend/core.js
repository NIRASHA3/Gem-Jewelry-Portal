import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import jwt from "jsonwebtoken";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { z } from "zod";
export const db = new PrismaClient();
export const profile = { id: true, name: true, email: true, role: true };
export function check(
  ok,
  message = "Action unavailable at this stage",
  status = 409,
) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
export async function auth(req, res, next) {
  let id;
  try {
    id = jwt.verify(
      req.headers.authorization?.split(" ")[1],
      process.env.JWT_SECRET,
    ).id;
  } catch {
    check(false, "Please sign in again", 401);
  }
  req.user = await db.user.findUnique({ where: { id }, select: profile });
  check(req.user, "Unknown account", 401);
  next();
}
export const roles =
  (...allowed) =>
  (req, res, next) => {
    check(allowed.includes(req.user.role), "Access denied", 403);
    next();
  };
mkdirSync("uploads", { recursive: true });
const types = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "video/mp4": "mp4",
  "video/webm": "webm",
};
export const upload = multer({
  limits: { fileSize: 20000000, files: 8 },
  storage: multer.diskStorage({
    destination: "uploads",
    filename(req, file, done) {
      const ext = types[file.mimetype];
      if (
        !ext ||
        !(
          file.fieldname === "video"
            ? ["mp4", "webm"]
            : file.fieldname === "certificate"
              ? ["jpg", "png", "webp", "pdf"]
              : ["jpg", "png", "webp"]
        ).includes(ext)
      )
        return done(
          Object.assign(new Error("Unsupported file format"), { status: 400 }),
        );
      done(null, randomUUID() + "." + ext);
    },
  }),
});
export const str = z.string().trim().min(1).max(2000),
  num = z.coerce.number().finite().positive().max(1e12),
  id = num.int(),
  opt = z.string().trim().max(4000).default(""),
  date = z.coerce.date();
export function parse(body, fields) {
  return z.object(fields).parse(body);
}
export function words(keys) {
  return Object.fromEntries(keys.split(" ").map((k) => [k, str]));
}
