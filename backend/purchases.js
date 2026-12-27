import { Router } from "express";
import { z } from "zod";
import {
  db,
  profile,
  roles,
  check,
  upload,
  str,
  num,
  id,
  opt,
  date,
  parse,
  words,
} from "./core.js";
const router = Router();
export default router;
const files = upload.fields([
  { name: "photos", maxCount: 6 },
  { name: "video", maxCount: 1 },
  { name: "certificate", maxCount: 1 },
]);
const media = (req) => ({
  create: Object.values(req.files || {})
    .flat()
    .map((f) => ({ kind: f.fieldname, url: "/uploads/" + f.filename })),
});
function declaration(body) {
  return parse(body, {
    ...words(
      "gemType dimensions colour shape cut treatment origin preferredLocation",
    ),
    declaredWeight: num,
    certificateAvailable: z.literal("on").optional().transform(Boolean),
    certificateLab: opt,
    certificateNumber: opt,
    askingPrice: body.askingPrice ? num : z.any().transform(() => null),
    ownership: z.literal("on").transform(() => true),
    preferredDate: date,
    notes: opt,
  });
}
const scopes = {
  CUSTOMER: (id) => ({ userId: id }),
  ADMIN: () => ({}),
  GEMOLOGIST: (id) => ({ inspection: { is: { assignedGemologistId: id } } }),
  COMPLIANCE: () => ({ status: "KYC_PENDING" }),
  FINANCE: () => ({ payment: { isNot: null } }),
};
const scope = ({ role, id }) => scopes[role](id);
router.get("/", async (req, res) =>
  res.json(
    await db.purchaseSubmission.findMany({
      where: scope(req.user),
      select: {
        id: true,
        gemType: true,
        declaredWeight: true,
        status: true,
        createdAt: true,
        user: { select: profile },
      },
      orderBy: { updatedAt: "desc" },
    }),
  ),
);
router.post("/", roles("CUSTOMER"), files, async (req, res) => {
  const userId = req.user.id;
  res.json(
    await db.purchaseSubmission.create({
      data: {
        ...declaration(req.body),
        userId,
        media: media(req),
        status: "SUBMITTED",
        logs: {
          create: {
            userId,
            action: "Submit",
            newStatus: "SUBMITTED",
            details: "",
          },
        },
      },
    }),
  );
});
// Each transition is authorized on the server. The UI receives only available actions.
const transitions = {
  review: ["ADMIN", "SUBMITTED", "PRELIMINARY_REVIEW"],
  requestInfo: ["ADMIN", "SUBMITTED PRELIMINARY_REVIEW", "NEEDS_INFORMATION"],
  resubmit: ["CUSTOMER", "NEEDS_INFORMATION", "SUBMITTED"],
  decline: ["ADMIN", "SUBMITTED PRELIMINARY_REVIEW PREQUALIFIED", "DECLINED"],
  prequalify: ["ADMIN", "SUBMITTED PRELIMINARY_REVIEW", "PREQUALIFIED"],
  identity: ["CUSTOMER", "PREQUALIFIED", "KYC_PENDING"],
  verify: ["COMPLIANCE", "KYC_PENDING", "PREQUALIFIED"],
  rejectIdentity: ["COMPLIANCE", "KYC_PENDING", "DECLINED"],
  manualReview: ["COMPLIANCE", "KYC_PENDING", "KYC_PENDING"],
  schedule: ["ADMIN", "PREQUALIFIED", "INSPECTION_SCHEDULED"],
  receive: ["ADMIN GEMOLOGIST", "INSPECTION_SCHEDULED", "ITEM_RECEIVED"],
  inspect: ["GEMOLOGIST", "ITEM_RECEIVED", "GEMOLOGIST_REVIEW"],
  report: ["GEMOLOGIST", "GEMOLOGIST_REVIEW", "VALUATION_PENDING"],
  valuation: ["GEMOLOGIST", "VALUATION_PENDING", "VALUATION_PENDING"],
  offer: [
    "ADMIN",
    "VALUATION_PENDING OFFER_REVIEW_REQUESTED OFFER_EXPIRED",
    "OFFERED",
  ],
  accept: ["CUSTOMER", "OFFERED", "OFFER_ACCEPTED"],
  reject: ["CUSTOMER", "OFFERED", "OFFER_DECLINED"],
  requestReview: ["CUSTOMER", "OFFERED", "OFFER_REVIEW_REQUESTED"],
  expire: ["ADMIN CUSTOMER", "OFFERED", "OFFER_EXPIRED"],
  returnGem: [
    "ADMIN",
    "OFFER_DECLINED OFFER_EXPIRED VALUATION_PENDING",
    "RETURN_PENDING",
  ],
  close: ["ADMIN", "RETURN_PENDING DECLINED", "CLOSED"],
  agreement: ["ADMIN", "OFFER_ACCEPTED", "AGREEMENT_PENDING"],
  sign: ["CUSTOMER", "AGREEMENT_PENDING", "PAYOUT_PENDING"],
  approve: ["FINANCE", "PAYOUT_PENDING", "PAYOUT_PENDING"],
  pay: ["FINANCE", "PAYOUT_PENDING", "PAID"],
  inventory: ["ADMIN", "PAID", "INVENTORY_CREATED"],
  complete: ["ADMIN", "INVENTORY_CREATED", "COMPLETED"],
  custody: ["ADMIN GEMOLOGIST", "*", null],
  certificate: ["ADMIN GEMOLOGIST", "*", null],
};
function actions(c, role) {
  return Object.keys(transitions).filter((key) => {
    const [roles, stages] = transitions[key];
    if (
      !roles.split(" ").includes(role) ||
      !(stages === "*" || stages.split(" ").includes(c.status))
    )
      return false;
    switch (key) {
      case "schedule":
        return c.kyc?.status === "VERIFIED";
      case "identity":
        return !c.kyc;
      case "valuation":
        return !c.valuation;
      case "offer":
        return !!c.valuation;
      case "approve":
        return c.payment?.status === "PENDING";
      case "pay":
        return c.payment?.status === "APPROVED";
      case "expire":
        return c.offers[0]?.expiryDate <= new Date();
      case "accept":
      case "reject":
      case "requestReview":
        return c.offers[0]?.expiryDate > new Date();
      case "custody":
      case "certificate":
        return !["COMPLETED", "CLOSED", "DECLINED"].includes(c.status);
      default:
        return true;
    }
  });
}
const include = {
  kyc: true,
  inspection: { include: { user: { select: profile } } },
  report: true,
  valuation: true,
  offers: { orderBy: { id: "desc" } },
  agreement: true,
  payment: true,
  certificate: true,
};
const lookup = (req) => ({ id: id.parse(req.params.id), ...scope(req.user) });
router.get("/:id", async (req, res) => {
  const { role } = req.user;
  const c = await db.purchaseSubmission.findFirstOrThrow({
    where: lookup(req),
    include: {
      ...include,
      user: { select: profile },
      media: true,
      custody: { orderBy: { id: "asc" } },
      logs: { orderBy: { id: "asc" }, include: { user: { select: profile } } },
    },
  });
  c.actions = actions(c, role);
  if (role !== "COMPLIANCE" && c.kyc) c.kyc = { status: c.kyc.status };
  if (!["ADMIN", "GEMOLOGIST"].includes(role)) delete c.valuation;
  if (role !== "ADMIN")
    c.logs = c.logs
      .filter((l) => l.previousStatus !== l.newStatus)
      .map(({ newStatus, createdAt, details, action }) => ({
        newStatus,
        createdAt,
        details: ["decline", "requestInfo", "requestReview"].includes(action)
          ? details
          : "",
      }));
  res.json(c);
});
router.post("/:id/:action", files, async (req, res) => {
  const { action } = req.params,
    b = req.body,
    userId = req.user.id,
    notes = opt.parse(b.notes);
  res.json(
    await db.$transaction(
      async (tx) => {
        const c = await tx.purchaseSubmission.findFirstOrThrow({
          where: lookup(req),
          include,
        });
        check(
          actions(c, req.user.role).includes(action),
          "Unavailable action. Refresh this case.",
          403,
        );
        const submissionId = c.id,
          status = transitions[action][2] || c.status,
          latest = c.offers[0];
        let changes = {};
        switch (action) {
          case "decline":
          case "requestInfo":
          case "requestReview":
            str.parse(notes);
            break;
          case "resubmit":
            changes = { ...declaration(b), media: media(req) };
            break;
          case "identity":
            await tx.sellerVerification.create({
              data: {
                ...parse(
                  b,
                  words("fullName identityType identityNumber address phone"),
                ),
                userId,
                purchaseSubmissionId: submissionId,
                status: "PENDING",
                notes: "",
              },
            });
            break;
          case "verify":
          case "rejectIdentity":
          case "manualReview":
            await tx.sellerVerification.update({
              where: { purchaseSubmissionId: submissionId },
              data: {
                status: {
                  verify: "VERIFIED",
                  rejectIdentity: "REJECTED",
                  manualReview: "MANUAL_REVIEW",
                }[action],
                notes,
              },
            });
            break;
          case "schedule": {
            const data = parse(b, {
              location: str,
              date,
              assignedGemologistId: id,
            });
            await tx.user.findFirstOrThrow({
              where: { id: data.assignedGemologistId, role: "GEMOLOGIST" },
            });
            await tx.inspectionAppointment.create({
              data: { ...data, submissionId, status: "SCHEDULED", notes },
            });
            break;
          }
          case "receive":
            await tx.inspectionAppointment.update({
              where: { submissionId },
              data: { status: "RECEIVED" },
            });
            break;
          case "report":
            await tx.gemologistReport.create({
              data: {
                submissionId,
                gemologistId: userId,
                ...parse(b, {
                  ...words(
                    "verifiedGemType verifiedDimensions verifiedColour clarity transparency verifiedShape cutQuality treatmentConclusion originConclusion",
                  ),
                  verifiedWeight: num,
                  comments: opt,
                }),
              },
            });
            await tx.inspectionAppointment.update({
              where: { submissionId },
              data: { status: "COMPLETED" },
            });
            break;
          case "certificate": {
            const data = {
              ...parse(b, {
                laboratory: str,
                reportNumber: str,
                result: z.enum([
                  "PENDING",
                  "VERIFIED",
                  "MISMATCH",
                  "UNABLE_TO_VERIFY",
                ]),
              }),
              verifiedBy: userId,
              verifiedAt: new Date(),
              notes,
            };
            await tx.certificateVerification.upsert({
              where: { submissionId },
              create: { submissionId, ...data },
              update: data,
            });
            break;
          }
          case "custody":
            await tx.custodyRecord.create({
              data: {
                ...parse(
                  b,
                  words("action fromPerson toPerson location condition"),
                ),
                submissionId,
                notes,
                createdBy: userId,
              },
            });
            break;
          case "valuation":
            await tx.valuation.create({
              data: {
                submissionId,
                gemologistId: userId,
                ...parse(b, {
                  referenceValue: num,
                  recommendedPurchaseValue: num,
                  comments: opt,
                }),
              },
            });
            break;
          case "offer":
            await tx.purchaseOffer.create({
              data: {
                submissionId,
                approvedBy: userId,
                currency: "LKR",
                status: "ACTIVE",
                ...parse(b, {
                  amount: num,
                  terms: str,
                  expiryDate: date.refine(
                    (d) => d > new Date(),
                    "Choose a future expiry",
                  ),
                }),
              },
            });
            break;
          case "agreement":
            await tx.saleAgreement.create({
              data: {
                submissionId,
                offerId: latest.id,
                status: "PENDING",
                notes,
                acceptedAt: null,
              },
            });
            break;
          case "sign":
            await tx.saleAgreement.update({
              where: { submissionId },
              data: { acceptedAt: new Date(), status: "SIGNED" },
            });
            await tx.sellerPayment.create({
              data: {
                submissionId,
                status: "PENDING",
                amount: latest.amount,
                paymentMethod: str.parse(b.paymentMethod),
                reference: "",
              },
            });
            break;
          case "approve":
            await tx.sellerPayment.update({
              where: { submissionId },
              data: { status: "APPROVED", approvedBy: userId },
            });
            break;
          case "pay":
            await tx.sellerPayment.update({
              where: { submissionId },
              data: {
                status: "PAID",
                paidAt: new Date(),
                reference: str.parse(b.reference),
              },
            });
            break;
          case "inventory": {
            check(c.payment.status === "PAID");
            const r = c.report,
              cert =
                c.certificate?.result === "VERIFIED" ? c.certificate : null;
            await tx.gem.create({
              data: {
                submissionId,
                sku: "ACQ-" + submissionId,
                name: r.verifiedGemType,
                gemType: r.verifiedGemType,
                caratWeight: r.verifiedWeight,
                dimensions: r.verifiedDimensions,
                colour: r.verifiedColour,
                shape: r.verifiedShape,
                cut: r.cutQuality,
                clarity: r.clarity,
                transparency: r.transparency,
                treatment: r.treatmentConclusion,
                origin: r.originConclusion,
                certificateLab: cert?.laboratory || "",
                certificateNumber: cert?.reportNumber || "",
                priceLKR: num.parse(b.priceLKR),
                description: "",
                imageUrl: "",
                status: "HIDDEN",
              },
            });
            break;
          }
        }
        const offerStatus = {
          accept: "ACCEPTED",
          reject: "DECLINED",
          requestReview: "REVIEW_REQUESTED",
          expire: "EXPIRED",
        }[action];
        if (offerStatus)
          await tx.purchaseOffer.update({
            where: { id: latest.id, status: "ACTIVE" },
            data: { status: offerStatus },
          });
        return tx.purchaseSubmission.update({
          where: { id: submissionId, status: c.status },
          data: {
            ...changes,
            status,
            logs: {
              create: {
                userId,
                action,
                previousStatus: c.status,
                newStatus: status,
                details: notes,
              },
            },
          },
        });
      },
      { isolationLevel: "Serializable" },
    ),
  );
});
