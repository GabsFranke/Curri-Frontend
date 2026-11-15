/**
 * What Curri costs, in dollars: per CV and per profile import for each model,
 * the sign-up credit and the monthly plan. The home page receipt and the
 * pricing page both read these.
 */
import { intlLocale } from "@/lib/i18n/format";

/**
 * Estimates, measured 2026-11-06 from billed tokens at prod's 45% markup and
 * rounded up to the next 5 cents. A CV: GLM $0.35, Claude Sonnet $0.50. The
 * measurements under them: one GLM prod run $0.30 and Claude Sonnet $0.45 on
 * average at its default thinking level (five local runs, $0.39 to $0.60; two
 * prod runs at xhigh cost $0.70 and $0.83); the constants sit above those
 * averages. A profile import is a projection for an empty profile: Claude's
 * merges into an existing profile cost $0.31 to $0.40, and GLM has no run yet.
 */
export const MODEL_PRICES = {
  glm: { label: "GLM", cv: 0.35, profileImport: 0.2 },
  claude: { label: "Claude Sonnet", cv: 0.5, profileImport: 0.5 },
} as const;

export type PricedModel = keyof typeof MODEL_PRICES;

/**
 * A CV's estimated price by model id, for the model setting only (the public
 * pages read MODEL_PRICES). Sonnet ($0.50) and GLM-5 ($0.35) are the measured
 * estimates above. The others are worked out from Bedrock token prices, rounded
 * up to the next 5 cents, assuming the same tokens per CV. Opus: every Opus 5.5
 * rate (input, output, cache read, cache write) is twice Sonnet 5.5's, so
 * 2 x $0.50. Haiku: Haiku 5.5's rates are 1/20 of Sonnet's, and cache reads
 * 1/10, so at most $0.05. GLM-4.7 Flash: input is 0.12x GLM-5's and a GLM CV is
 * almost all input, so about $0.04. A model with no entry shows no price.
 */
export const MODEL_CV_PRICES: Record<string, number> = {
  "us.anthropic.claude-haiku-5-5": 0.05,
  "us.anthropic.claude-sonnet-5-5": 0.5,
  "us.anthropic.claude-opus-5-5": 1.0,
  "zai.glm-4.7-flash": 0.05,
  "zai.glm-5": 0.35,
};

/** How much less a CV costs with GLM than with Claude Sonnet, in whole percent. */
export const GLM_SAVING_PERCENT = Math.round((1 - MODEL_PRICES.glm.cv / MODEL_PRICES.claude.cv) * 100);

/** Free credit on sign-up, in dollars. */
export const SIGNUP_CREDIT = 5;

/** The monthly plan: what it costs and the credit it adds each month, in dollars. */
export const MONTHLY_PLAN = { price: 10, credits: 11 } as const;

/**
 * The fixed one-time top-ups Lemon Squeezy sells, in dollars, smallest first.
 * The pricing page reads the live amounts from the billing config and falls
 * back to these; the server-rendered home page always shows these.
 */
export const TOP_UP_AMOUNTS = [10, 100] as const;

export interface MonthEstimate {
  importCost: number;
  cvsCost: number;
  subtotal: number;
  /** The part of the subtotal the sign-up credit covers. */
  credit: number;
  /** What is left to pay once the credit is used. */
  due: number;
  /** Credit left over. */
  left: number;
  /** CVs the monthly plan's credit makes, with the same import choice. */
  monthlyCvs: number;
}

/** Money in whole cents, so sums carry no float noise. */
const toCents = (dollars: number) => Math.round(dollars * 100);
const toDollars = (cents: number) => cents / 100;

/** How many CVs `credit` dollars make with `model`, after a profile import when `withImport`; never below 0. */
export function cvsFor(credit: number, model: PricedModel, withImport = false): number {
  const prices = MODEL_PRICES[model];
  const available = toCents(credit) - (withImport ? toCents(prices.profileImport) : 0);
  return Math.max(0, Math.floor(available / toCents(prices.cv)));
}

/** A first month: `cvs` CVs with `model` (and a profile import when `withImport`), against the sign-up credit. */
export function estimateMonth(model: PricedModel, cvs: number, withImport: boolean): MonthEstimate {
  const prices = MODEL_PRICES[model];
  const importCents = withImport ? toCents(prices.profileImport) : 0;
  const cvsCents = cvs * toCents(prices.cv);
  const subtotalCents = importCents + cvsCents;
  const creditCents = toCents(SIGNUP_CREDIT);
  return {
    importCost: toDollars(importCents),
    cvsCost: toDollars(cvsCents),
    subtotal: toDollars(subtotalCents),
    credit: toDollars(Math.min(creditCents, subtotalCents)),
    due: toDollars(Math.max(0, subtotalCents - creditCents)),
    left: toDollars(Math.max(0, creditCents - subtotalCents)),
    monthlyCvs: cvsFor(MONTHLY_PLAN.credits, model, withImport),
  };
}

/** Dollars and cents in the site locale's format: "$4.82" in English, or "-$1.00" for a negative amount. */
export function formatMoney(value: number, locale = "en"): string {
  // + 0: a rounded -0 would print as "-$0.00".
  return new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency: "USD" }).format(toDollars(toCents(value)) + 0);
}

/** Whole dollars in the site locale's format: "$5" in English. */
export function formatWholeMoney(value: number, locale = "en"): string {
  return new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value);
}
