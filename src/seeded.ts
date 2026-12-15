import type { InvoiceInput } from "./types.js";

/** Seeded demo invoices — one per verdict. Fictional companies/amounts. */
export const SEEDED_INVOICES: InvoiceInput[] = [
  {
    id: "INV-2026-001",
    supplierName: "Nusantara Components",
    payerName: "Pacific Retail Group",
    amountUsd: 18_400,
    dueInDays: 30,
    payerConcentration: 0.18,
    duplicateFlag: false,
    payer: {
      onTimeRate: 0.97, avgDelayDays: 1, disputes: 1, invoicesPaid: 142,
      defaults: 0, accountAgeDays: 1095, avgTicket: 16_900,
      kycVerified: true, countryRiskTier: 0,
    },
    horizon: { accountExists: true, balanceUsd: 62_000, txCount: 840,
      trustlineCount: 3, observedAgeDays: 720, paymentsLast90d: 38 },
  },
  {
    id: "INV-2026-002",
    supplierName: "Garuda Textiles",
    payerName: "Meridian Apparel Co",
    amountUsd: 42_000,
    dueInDays: 75,
    payerConcentration: 0.52,
    duplicateFlag: false,
    payer: {
      onTimeRate: 0.71, avgDelayDays: 17, disputes: 6, invoicesPaid: 57,
      defaults: 0, accountAgeDays: 540, avgTicket: 21_000,
      kycVerified: true, countryRiskTier: 1,
    },
    horizon: { accountExists: true, balanceUsd: 4_000, txCount: 210,
      trustlineCount: 1, observedAgeDays: 400, paymentsLast90d: 11 },
  },
  {
    id: "INV-2026-003",
    supplierName: "Borneo Timber Works",
    payerName: "HarbourBuild Ltd",
    amountUsd: 27_500,
    dueInDays: 90,
    payerConcentration: 0.70,
    duplicateFlag: false,
    payer: {
      onTimeRate: 0.55, avgDelayDays: 31, disputes: 3, invoicesPaid: 19,
      defaults: 0, accountAgeDays: 260, avgTicket: 11_000,
      kycVerified: true, countryRiskTier: 1,
    },
    horizon: { accountExists: true, balanceUsd: 2_100, txCount: 64,
      trustlineCount: 1, observedAgeDays: 210, paymentsLast90d: 4 },
  },
  {
    id: "INV-2026-004",
    supplierName: "Sunda Electronics",
    payerName: "QuickFlip Trading",
    amountUsd: 96_000,
    dueInDays: 75,
    payerConcentration: 0.81,
    duplicateFlag: true,
    payer: {
      onTimeRate: 0.42, avgDelayDays: 38, disputes: 6, invoicesPaid: 11,
      defaults: 1, accountAgeDays: 95, avgTicket: 8_500,
      kycVerified: false, countryRiskTier: 2,
    },
    horizon: { accountExists: false },
  },
];
