export type Verdict = "ACCEPT" | "HAIRCUT" | "CONVERT" | "REJECT";

export interface PayerHistory {
  /** 0..1 share of past invoices paid on or before due date */
  onTimeRate: number;
  avgDelayDays: number;
  disputes: number;
  invoicesPaid: number;
  defaults: number;
  accountAgeDays: number;
  /** typical invoice size for this payer, same currency units as amount */
  avgTicket: number;
  kycVerified: boolean;
  /** 0 = low risk jurisdiction, 1 = medium, 2 = high (operator-assigned tier) */
  countryRiskTier: 0 | 1 | 2;
}

export interface HorizonSignals {
  accountExists: boolean;
  /** approximate native + stable balance in USD, if known */
  balanceUsd?: number;
  txCount?: number;
  trustlineCount?: number;
  /** days since first observed transaction */
  observedAgeDays?: number;
  paymentsLast90d?: number;
}

export interface InvoiceInput {
  id: string;
  supplierName: string;
  payerName: string;
  amountUsd: number;
  dueInDays: number;
  /** share of supplier revenue from this payer, 0..1 */
  payerConcentration: number;
  /** same invoice hash already financed elsewhere */
  duplicateFlag: boolean;
  payer: PayerHistory;
  horizon?: HorizonSignals;
}

export interface FactorScore {
  factor: string;
  points: number;
  maxPoints: number;
  note: string;
}

export interface EscrowTerms {
  mode: "claimable-balance" | "soroban" | "none";
  advanceRate: number; // 0..1 of face value advanced to supplier
  haircutPct: number;
  feeBps: number;
  lockDays: number;
  upfrontPct: number; // payer pays this share immediately (CONVERT)
  tranches: number;
  beneficiaryClaimAfterDays: number;
  funderReclaimAfterDays: number;
}

export interface RiskAssessment {
  invoiceId: string;
  score: number; // 0..100, higher = safer
  verdict: Verdict;
  hardGate?: string;
  factors: FactorScore[];
  reasons: string[];
  terms: EscrowTerms;
}
