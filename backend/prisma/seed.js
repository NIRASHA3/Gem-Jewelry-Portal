import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
const db = new PrismaClient();
const stones = [
  ["Blue Sapphire", "Royal blue", "Oval", 2.41, 890000],
  ["Ruby", "Crimson", "Cushion", 1.62, 640000],
  ["Padparadscha", "Peach", "Pear", 2.08, 1450000],
  ["Yellow Sapphire", "Gold", "Emerald", 3.2, 420000],
  ["Star Sapphire", "Steel blue", "Round", 5.3, 360000],
  ["Garnet", "Burgundy", "Round", 1.95, 95000],
];
async function seed() {
  const users = {},
    passwordHash = await bcrypt.hash("Ceylon123!", 10);
  for (const role of [
    "CUSTOMER",
    "ADMIN",
    "GEMOLOGIST",
    "COMPLIANCE",
    "FINANCE",
  ]) {
    const email = role.toLowerCase() + "@gemportal.lk";
    users[role] = (
      await db.user.upsert({
        where: { email },
        update: {},
        create: {
          name:
            role === "CUSTOMER"
              ? "Amaya Silva"
              : role[0] + role.slice(1).toLowerCase(),
          email,
          passwordHash,
          role,
        },
      })
    ).id;
  }
  const {
    CUSTOMER: userId,
    GEMOLOGIST: gemologistId,
    ADMIN: approvedBy,
  } = users;
  for (const [
    i,
    [name, colour, shape, caratWeight, priceLKR],
  ] of stones.entries()) {
    const sku = "CEY-00" + (i + 1);
    await db.gem.upsert({
      where: { sku },
      update: {},
      create: {
        sku,
        name,
        colour,
        shape,
        caratWeight,
        priceLKR,
        gemType: name,
        clarity: i === 4 ? "Included" : "Eye clean",
        cut: i === 4 ? "Cabochon" : "Excellent",
        dimensions: 6 + i + " × 5 × 4 mm",
        transparency: i === 4 ? "Translucent" : "Transparent",
        origin: i === 1 ? "Mozambique" : "Sri Lanka",
        treatment: i % 2 ? "Heated" : "Unheated",
        certificateLab: "Demo Gem Lab",
        certificateNumber: "DGL-120" + i,
        status: "AVAILABLE",
        imageUrl: "tile:" + i,
        description:
          "A " +
          colour.toLowerCase() +
          " " +
          name.toLowerCase() +
          " with a distinctive " +
          shape.toLowerCase() +
          " outline.",
      },
    });
  }
  const gem = await db.gem.findUnique({ where: { sku: "CEY-001" } });
  if (!(await db.customJewelryRequest.count({ where: { userId } })))
    await db.customJewelryRequest.createMany({
      data: ["Ring", "Pendant"].map((jewelryType, i) => ({
        userId,
        jewelryType,
        gemSource: i ? "COMPANY_GEM" : "OWN_GEM",
        gemId: i ? gem.id : null,
        ownGemDescription: i ? "" : "Family ruby",
        metal: "18k gold",
        metalColour: "Yellow",
        size: i ? "18 mm" : "US 6",
        style: i ? "Halo" : "Solitaire",
        engraving: "",
        designNotes: "Polished finish",
        referenceImage: "",
        status: i ? "QUOTATION_SENT" : "PENDING_REVIEW",
        quotationAmount: i ? 125000 : null,
      })),
    });
  if (await db.purchaseSubmission.count({ where: { userId } })) return;
  for (const [i, status] of [
    "SUBMITTED",
    "KYC_PENDING",
    "INSPECTION_SCHEDULED",
    "OFFERED",
    "PAYOUT_PENDING",
  ].entries()) {
    const [gemType, colour, shape, declaredWeight, price] = stones[i];
    const amount = price * 0.7,
      location = "Colombo showroom",
      preferredDate = new Date(Date.now() + 86400000 * 3);
    const stages = [
      "SUBMITTED",
      "PREQUALIFIED",
      "KYC_PENDING",
      "PREQUALIFIED",
      "INSPECTION_SCHEDULED",
      "ITEM_RECEIVED",
      "GEMOLOGIST_REVIEW",
      "VALUATION_PENDING",
      "OFFERED",
      "OFFER_ACCEPTED",
      "AGREEMENT_PENDING",
      "PAYOUT_PENDING",
    ].slice(0, [1, 3, 5, 9, 12][i]);
    const data = {
      userId,
      status,
      gemType,
      colour,
      shape,
      declaredWeight,
      dimensions: "8 × 6 mm",
      cut: "Mixed",
      treatment: "Unknown",
      origin: "Sri Lanka",
      certificateAvailable: false,
      certificateLab: "",
      certificateNumber: "",
      ownership: true,
      preferredLocation: location,
      preferredDate,
      notes: "",
      logs: {
        create: stages.map((newStatus, j) => ({
          userId: [0, 2, 9, 11].includes(j)
            ? userId
            : j === 3
              ? users.COMPLIANCE
              : [6, 7].includes(j)
                ? gemologistId
                : approvedBy,
          newStatus,
          previousStatus: stages[j - 1],
          action: "Demo milestone",
          details: "",
        })),
      },
    };
    if (i)
      data.kyc = {
        create: {
          userId,
          fullName: "Amaya Silva",
          identityType: "NIC",
          identityNumber: "DEMO-001",
          address: "Colombo",
          phone: "0000000000",
          status: i === 1 ? "PENDING" : "VERIFIED",
          notes: "",
        },
      };
    if (i >= 2)
      data.inspection = {
        create: {
          assignedGemologistId: gemologistId,
          location,
          date: i === 2 ? preferredDate : new Date(),
          status: i === 2 ? "SCHEDULED" : "COMPLETED",
          notes: "",
        },
      };
    if (i >= 3) {
      data.report = {
        create: {
          gemologistId,
          verifiedGemType: gemType,
          verifiedWeight: declaredWeight - 0.05,
          verifiedDimensions: data.dimensions,
          verifiedColour: colour,
          clarity: "Slightly included",
          transparency: "Translucent",
          verifiedShape: shape,
          cutQuality: "Good",
          treatmentConclusion: "Heated",
          originConclusion: "Sri Lanka",
          comments: "",
        },
      };
      data.valuation = {
        create: {
          gemologistId,
          referenceValue: price,
          recommendedPurchaseValue: amount,
          comments: "",
        },
      };
      data.offers = {
        create: {
          approvedBy,
          amount,
          currency: "LKR",
          expiryDate: new Date(Date.now() + 604800000),
          status: i === 3 ? "ACTIVE" : "ACCEPTED",
          terms: "Full payment after signed agreement.",
        },
      };
    }
    const c = await db.purchaseSubmission.create({
      data,
      include: { offers: true },
    });
    if (i === 4)
      await db.purchaseSubmission.update({
        where: { id: c.id },
        data: {
          agreement: {
            create: {
              offerId: c.offers[0].id,
              acceptedAt: new Date(),
              status: "SIGNED",
              notes: "",
            },
          },
          payment: {
            create: {
              amount,
              status: "PENDING",
              paymentMethod: "Bank transfer",
              reference: "",
            },
          },
        },
      });
  }
}
seed().finally(() => db.$disconnect());
