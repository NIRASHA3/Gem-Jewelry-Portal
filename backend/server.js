import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { GemStatus, DesignStatus } from "@prisma/client";
import {
  db,
  profile,
  auth,
  roles,
  upload,
  check,
  parse,
  words,
  str,
  num,
  id,
  opt,
} from "./core.js";
import purchases from "./purchases.js";
const app = express(),
  api = express.Router();
check(process.env.JWT_SECRET, "Set JWT_SECRET in backend/.env");
app.use(
  cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }),
  express.json(),
);
app.use(
  "/uploads",
  express.static("uploads", {
    setHeaders(res) {
      res.set("X-Content-Type-Options", "nosniff");
      res.set("Content-Security-Policy", "default-src 'none'; sandbox");
    },
  }),
);
app.use("/api", api);
for (const mode of ["login", "register"])
  api.post("/auth/" + mode, async (req, res) => {
    const { email, password } = parse(req.body, {
      email: z.string().trim().email().toLowerCase(),
      password: z.string().min(8).max(72),
    });
    const user =
      mode === "register"
        ? await db.user.create({
            data: {
              email,
              name: str.parse(req.body.name),
              passwordHash: await bcrypt.hash(password, 10),
              role: "CUSTOMER",
            },
          })
        : await db.user.findUnique({ where: { email } });
    check(
      user && (await bcrypt.compare(password, user.passwordHash)),
      "Invalid credentials",
      401,
    );
    const { passwordHash, ...safe } = user;
    res.json({
      user: safe,
      token: jwt.sign({ id: user.id }, process.env.JWT_SECRET, {
        expiresIn: "12h",
      }),
    });
  });
const admin = roles("ADMIN"),
  customer = roles("CUSTOMER"),
  both = roles("ADMIN", "CUSTOMER");
const where = (req) => ({ id: id.parse(req.params.id) });
api.get("/gems", async (req, res) => {
  const { q, gemType, origin, treatment, max } = req.query;
  res.json(
    await db.gem.findMany({
      where: {
        status: "AVAILABLE",
        gemType,
        origin,
        treatment,
        priceLKR: max ? { lte: num.parse(max) } : undefined,
        OR: q
          ? ["name", "colour", "gemType", "sku"].map((k) => ({
              [k]: { contains: String(q), mode: "insensitive" },
            }))
          : undefined,
      },
      orderBy: { id: "asc" },
    }),
  );
});
api.get("/gems/:id", async (req, res) =>
  res.json(
    await db.gem.findFirstOrThrow({
      where: { ...where(req), status: "AVAILABLE" },
    }),
  ),
);
api.use(auth);
api.get("/auth/me", (req, res) => res.json(req.user));
api.use("/purchase-submissions", purchases);
api.get("/admin/gemologists", admin, async (req, res) =>
  res.json(
    await db.user.findMany({ where: { role: "GEMOLOGIST" }, select: profile }),
  ),
);
api.get("/admin/gems", admin, async (req, res) =>
  res.json(await db.gem.findMany({ orderBy: { id: "desc" } })),
);
function gem(body) {
  return parse(body, {
    ...words(
      "sku name gemType colour clarity shape cut dimensions transparency origin treatment",
    ),
    certificateLab: opt,
    certificateNumber: opt,
    description: opt,
    imageUrl: opt.refine(
      (s) => !s || /^(https?:\/\/|\/|tile:)/.test(s),
      "Use an image URL or tile:0 through tile:5",
    ),
    priceLKR: num,
    caratWeight: num,
    status: z.nativeEnum(GemStatus),
  });
}
api.post("/gems", admin, async (req, res) =>
  res.json(await db.gem.create({ data: gem(req.body) })),
);
api.put("/gems/:id", admin, async (req, res) => {
  const data = gem(req.body);
  res.json(
    await db.gem.update({
      where: {
        ...where(req),
        orders: { none: { status: { in: ["PENDING", "PAYMENT_CONFIRMED"] } } },
      },
      data,
    }),
  );
});
const scope = (req) =>
  req.user.role === "ADMIN" ? {} : { userId: req.user.id };
api.get("/orders", both, async (req, res) =>
  res.json(
    await db.order.findMany({
      where: scope(req),
      include: { gem: true, user: { select: profile } },
      orderBy: { id: "desc" },
    }),
  ),
);
api.post("/orders", customer, async (req, res) =>
  res.json(
    await db.$transaction(async (tx) => {
      const gem = await tx.gem.update({
        where: { id: id.parse(req.body.gemId), status: "AVAILABLE" },
        data: { status: "RESERVED" },
      });
      return tx.order.create({
        data: {
          gemId: gem.id,
          amount: gem.priceLKR,
          userId: req.user.id,
          status: "PENDING",
        },
      });
    }),
  ),
);
api.patch("/orders/:id", admin, async (req, res) =>
  res.json(
    await db.$transaction(async (tx) => {
      const status = z
        .enum(["PAYMENT_CONFIRMED", "COMPLETED", "CANCELLED"])
        .parse(req.body.status);
      const order = await tx.order.update({
        where: {
          ...where(req),
          status: status === "COMPLETED" ? "PAYMENT_CONFIRMED" : "PENDING",
        },
        data: { status },
      });
      if (status !== "PAYMENT_CONFIRMED")
        await tx.gem.update({
          where: { id: order.gemId },
          data: { status: status === "COMPLETED" ? "SOLD" : "AVAILABLE" },
        });
      return order;
    }),
  ),
);
api.get("/custom-jewelry", both, async (req, res) =>
  res.json(
    await db.customJewelryRequest.findMany({
      where: scope(req),
      include: { gem: true, user: { select: profile } },
      orderBy: { id: "desc" },
    }),
  ),
);
api.post(
  "/custom-jewelry",
  customer,
  upload.single("referenceImage"),
  async (req, res) => {
    const data = parse(req.body, {
      gemSource: z.enum(["OWN_GEM", "COMPANY_GEM"]),
      ...words("jewelryType metal metalColour size style"),
      engraving: opt,
      designNotes: opt,
      ownGemDescription: opt,
    });
    if (data.gemSource === "COMPANY_GEM") {
      data.gemId = id.parse(req.body.gemId);
      await db.gem.findFirstOrThrow({
        where: { id: data.gemId, status: "AVAILABLE" },
      });
      data.ownGemDescription = "";
    } else str.parse(data.ownGemDescription);
    res.json(
      await db.customJewelryRequest.create({
        data: {
          ...data,
          userId: req.user.id,
          status: "PENDING_REVIEW",
          referenceImage: req.file ? "/uploads/" + req.file.filename : "",
        },
      }),
    );
  },
);
api.patch("/custom-jewelry/:id", admin, async (req, res) => {
  const status = z.nativeEnum(DesignStatus).parse(req.body.status);
  const quotationAmount = req.body.quotationAmount
    ? num.parse(req.body.quotationAmount)
    : null;
  check(
    status !== "QUOTATION_SENT" || quotationAmount,
    "Enter a quotation amount",
  );
  res.json(
    await db.customJewelryRequest.update({
      where: where(req),
      data: { status, quotationAmount },
    }),
  );
});
app.use((req, res) => res.status(404).json({ error: "Route not found" }));
app.use((err, req, res, next) => {
  const issue = err.issues?.[0];
  if (issue)
    return res
      .status(400)
      .json({ error: issue.path.join(".") + " " + issue.message });
  if (err.code === "P2002")
    return res.status(409).json({ error: "Record already exists" });
  if (err.code === "P2025")
    return res
      .status(404)
      .json({ error: "Record unavailable. Refresh and try again." });
  if (err.code === "P2034")
    return res
      .status(409)
      .json({ error: "Case changed. Refresh and try again." });
  if (err.name === "MulterError") err.status = 400;
  if (!err.status) console.error(err);
  res
    .status(err.status || 500)
    .json({
      error: err.status ? err.message : "Server error. Check API logs.",
    });
});
app.listen(process.env.PORT || 5000, () =>
  console.log("Gem portal API running"),
);
