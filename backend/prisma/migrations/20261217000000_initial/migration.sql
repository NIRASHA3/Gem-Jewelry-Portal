-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('CUSTOMER', 'ADMIN', 'GEMOLOGIST', 'COMPLIANCE', 'FINANCE');

-- CreateEnum
CREATE TYPE "GemStatus" AS ENUM ('AVAILABLE', 'RESERVED', 'SOLD', 'HIDDEN');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'PAYMENT_CONFIRMED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "Stage" AS ENUM ('DRAFT', 'SUBMITTED', 'PRELIMINARY_REVIEW', 'NEEDS_INFORMATION', 'DECLINED', 'PREQUALIFIED', 'KYC_PENDING', 'INSPECTION_SCHEDULED', 'ITEM_RECEIVED', 'GEMOLOGIST_REVIEW', 'VALUATION_PENDING', 'OFFERED', 'OFFER_REVIEW_REQUESTED', 'OFFER_ACCEPTED', 'OFFER_DECLINED', 'OFFER_EXPIRED', 'RETURN_PENDING', 'AGREEMENT_PENDING', 'PAYOUT_PENDING', 'PAID', 'INVENTORY_CREATED', 'COMPLETED', 'CLOSED');

-- CreateEnum
CREATE TYPE "Kyc" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'MANUAL_REVIEW');

-- CreateEnum
CREATE TYPE "Result" AS ENUM ('PENDING', 'VERIFIED', 'MISMATCH', 'UNABLE_TO_VERIFY');

-- CreateEnum
CREATE TYPE "OfferStatus" AS ENUM ('ACTIVE', 'ACCEPTED', 'DECLINED', 'REVIEW_REQUESTED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "PayStatus" AS ENUM ('PENDING', 'APPROVED', 'PROCESSING', 'PAID', 'FAILED');

-- CreateEnum
CREATE TYPE "Source" AS ENUM ('OWN_GEM', 'COMPANY_GEM');

-- CreateEnum
CREATE TYPE "DesignStatus" AS ENUM ('PENDING_REVIEW', 'DESIGN_APPROVED', 'QUOTATION_SENT', 'QUOTATION_ACCEPTED', 'IN_PRODUCTION', 'QUALITY_CHECK', 'READY', 'COMPLETED', 'CLOSED');

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Gem" (
    "id" SERIAL NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "gemType" TEXT NOT NULL,
    "caratWeight" DOUBLE PRECISION NOT NULL,
    "colour" TEXT NOT NULL,
    "clarity" TEXT NOT NULL,
    "shape" TEXT NOT NULL,
    "cut" TEXT NOT NULL,
    "dimensions" TEXT NOT NULL,
    "transparency" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "treatment" TEXT NOT NULL,
    "certificateLab" TEXT NOT NULL,
    "certificateNumber" TEXT NOT NULL,
    "priceLKR" DOUBLE PRECISION NOT NULL,
    "status" "GemStatus" NOT NULL,
    "description" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "submissionId" INTEGER,

    CONSTRAINT "Gem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" SERIAL NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "status" "OrderStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" INTEGER NOT NULL,
    "gemId" INTEGER NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseSubmission" (
    "id" SERIAL NOT NULL,
    "gemType" TEXT NOT NULL,
    "declaredWeight" DOUBLE PRECISION NOT NULL,
    "dimensions" TEXT NOT NULL,
    "colour" TEXT NOT NULL,
    "shape" TEXT NOT NULL,
    "cut" TEXT NOT NULL,
    "treatment" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "certificateAvailable" BOOLEAN NOT NULL,
    "certificateLab" TEXT NOT NULL,
    "certificateNumber" TEXT NOT NULL,
    "askingPrice" DOUBLE PRECISION,
    "ownership" BOOLEAN NOT NULL,
    "preferredLocation" TEXT NOT NULL,
    "preferredDate" TIMESTAMP(3) NOT NULL,
    "notes" TEXT NOT NULL,
    "status" "Stage" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" INTEGER NOT NULL,

    CONSTRAINT "PurchaseSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubmissionMedia" (
    "id" SERIAL NOT NULL,
    "kind" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "submissionId" INTEGER NOT NULL,

    CONSTRAINT "SubmissionMedia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SellerVerification" (
    "id" SERIAL NOT NULL,
    "fullName" TEXT NOT NULL,
    "identityType" TEXT NOT NULL,
    "identityNumber" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "status" "Kyc" NOT NULL,
    "notes" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" INTEGER NOT NULL,
    "purchaseSubmissionId" INTEGER NOT NULL,

    CONSTRAINT "SellerVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InspectionAppointment" (
    "id" SERIAL NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "location" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "assignedGemologistId" INTEGER NOT NULL,
    "submissionId" INTEGER NOT NULL,

    CONSTRAINT "InspectionAppointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustodyRecord" (
    "id" SERIAL NOT NULL,
    "action" TEXT NOT NULL,
    "fromPerson" TEXT NOT NULL,
    "toPerson" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdBy" INTEGER NOT NULL,
    "submissionId" INTEGER NOT NULL,

    CONSTRAINT "CustodyRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GemologistReport" (
    "id" SERIAL NOT NULL,
    "verifiedGemType" TEXT NOT NULL,
    "verifiedWeight" DOUBLE PRECISION NOT NULL,
    "verifiedDimensions" TEXT NOT NULL,
    "verifiedColour" TEXT NOT NULL,
    "clarity" TEXT NOT NULL,
    "transparency" TEXT NOT NULL,
    "verifiedShape" TEXT NOT NULL,
    "cutQuality" TEXT NOT NULL,
    "treatmentConclusion" TEXT NOT NULL,
    "originConclusion" TEXT NOT NULL,
    "comments" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "gemologistId" INTEGER NOT NULL,
    "submissionId" INTEGER NOT NULL,

    CONSTRAINT "GemologistReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CertificateVerification" (
    "id" SERIAL NOT NULL,
    "laboratory" TEXT NOT NULL,
    "reportNumber" TEXT NOT NULL,
    "result" "Result" NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL,
    "notes" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "verifiedBy" INTEGER NOT NULL,
    "submissionId" INTEGER NOT NULL,

    CONSTRAINT "CertificateVerification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Valuation" (
    "id" SERIAL NOT NULL,
    "referenceValue" DOUBLE PRECISION NOT NULL,
    "recommendedPurchaseValue" DOUBLE PRECISION NOT NULL,
    "comments" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "gemologistId" INTEGER NOT NULL,
    "submissionId" INTEGER NOT NULL,

    CONSTRAINT "Valuation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PurchaseOffer" (
    "id" SERIAL NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "currency" TEXT NOT NULL,
    "expiryDate" TIMESTAMP(3) NOT NULL,
    "status" "OfferStatus" NOT NULL,
    "terms" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "approvedBy" INTEGER NOT NULL,
    "submissionId" INTEGER NOT NULL,

    CONSTRAINT "PurchaseOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SaleAgreement" (
    "id" SERIAL NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "notes" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "submissionId" INTEGER NOT NULL,
    "offerId" INTEGER NOT NULL,

    CONSTRAINT "SaleAgreement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SellerPayment" (
    "id" SERIAL NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "paymentMethod" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "status" "PayStatus" NOT NULL,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "approvedBy" INTEGER,
    "submissionId" INTEGER NOT NULL,

    CONSTRAINT "SellerPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" SERIAL NOT NULL,
    "action" TEXT NOT NULL,
    "previousStatus" "Stage",
    "newStatus" "Stage" NOT NULL,
    "details" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" INTEGER NOT NULL,
    "submissionId" INTEGER,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomJewelryRequest" (
    "id" SERIAL NOT NULL,
    "gemSource" "Source" NOT NULL,
    "ownGemDescription" TEXT NOT NULL,
    "jewelryType" TEXT NOT NULL,
    "metal" TEXT NOT NULL,
    "metalColour" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "style" TEXT NOT NULL,
    "engraving" TEXT NOT NULL,
    "designNotes" TEXT NOT NULL,
    "referenceImage" TEXT NOT NULL,
    "status" "DesignStatus" NOT NULL,
    "quotationAmount" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" INTEGER NOT NULL,
    "gemId" INTEGER,

    CONSTRAINT "CustomJewelryRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Gem_sku_key" ON "Gem"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "Gem_submissionId_key" ON "Gem"("submissionId");

-- CreateIndex
CREATE UNIQUE INDEX "SellerVerification_purchaseSubmissionId_key" ON "SellerVerification"("purchaseSubmissionId");

-- CreateIndex
CREATE UNIQUE INDEX "InspectionAppointment_submissionId_key" ON "InspectionAppointment"("submissionId");

-- CreateIndex
CREATE UNIQUE INDEX "GemologistReport_submissionId_key" ON "GemologistReport"("submissionId");

-- CreateIndex
CREATE UNIQUE INDEX "CertificateVerification_submissionId_key" ON "CertificateVerification"("submissionId");

-- CreateIndex
CREATE UNIQUE INDEX "Valuation_submissionId_key" ON "Valuation"("submissionId");

-- CreateIndex
CREATE UNIQUE INDEX "SaleAgreement_submissionId_key" ON "SaleAgreement"("submissionId");

-- CreateIndex
CREATE UNIQUE INDEX "SaleAgreement_offerId_key" ON "SaleAgreement"("offerId");

-- CreateIndex
CREATE UNIQUE INDEX "SellerPayment_submissionId_key" ON "SellerPayment"("submissionId");

-- AddForeignKey
ALTER TABLE "Gem" ADD CONSTRAINT "Gem_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "PurchaseSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_gemId_fkey" FOREIGN KEY ("gemId") REFERENCES "Gem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseSubmission" ADD CONSTRAINT "PurchaseSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubmissionMedia" ADD CONSTRAINT "SubmissionMedia_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "PurchaseSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerVerification" ADD CONSTRAINT "SellerVerification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerVerification" ADD CONSTRAINT "SellerVerification_purchaseSubmissionId_fkey" FOREIGN KEY ("purchaseSubmissionId") REFERENCES "PurchaseSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionAppointment" ADD CONSTRAINT "InspectionAppointment_assignedGemologistId_fkey" FOREIGN KEY ("assignedGemologistId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InspectionAppointment" ADD CONSTRAINT "InspectionAppointment_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "PurchaseSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustodyRecord" ADD CONSTRAINT "CustodyRecord_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustodyRecord" ADD CONSTRAINT "CustodyRecord_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "PurchaseSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GemologistReport" ADD CONSTRAINT "GemologistReport_gemologistId_fkey" FOREIGN KEY ("gemologistId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GemologistReport" ADD CONSTRAINT "GemologistReport_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "PurchaseSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateVerification" ADD CONSTRAINT "CertificateVerification_verifiedBy_fkey" FOREIGN KEY ("verifiedBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CertificateVerification" ADD CONSTRAINT "CertificateVerification_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "PurchaseSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Valuation" ADD CONSTRAINT "Valuation_gemologistId_fkey" FOREIGN KEY ("gemologistId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Valuation" ADD CONSTRAINT "Valuation_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "PurchaseSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOffer" ADD CONSTRAINT "PurchaseOffer_approvedBy_fkey" FOREIGN KEY ("approvedBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PurchaseOffer" ADD CONSTRAINT "PurchaseOffer_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "PurchaseSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleAgreement" ADD CONSTRAINT "SaleAgreement_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "PurchaseSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaleAgreement" ADD CONSTRAINT "SaleAgreement_offerId_fkey" FOREIGN KEY ("offerId") REFERENCES "PurchaseOffer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerPayment" ADD CONSTRAINT "SellerPayment_approvedBy_fkey" FOREIGN KEY ("approvedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerPayment" ADD CONSTRAINT "SellerPayment_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "PurchaseSubmission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "PurchaseSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomJewelryRequest" ADD CONSTRAINT "CustomJewelryRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomJewelryRequest" ADD CONSTRAINT "CustomJewelryRequest_gemId_fkey" FOREIGN KEY ("gemId") REFERENCES "Gem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

