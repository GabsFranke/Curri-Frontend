import type { FaqItem } from "@/components/public";
import type { MarketingT } from "@/components/landing/marketingT";
import { GLM_SAVING_PERCENT } from "@/lib/pricing";

/** What every account gets, whatever it pays. */
export const included = (t: MarketingT): string[] => t.raw("pricing.included.items") as string[];

/** The pricing FAQ: shown on the page and, word for word, in its FAQPage JSON-LD. */
export const pricingFaqs = (t: MarketingT): FaqItem[] => [
  {
    question: t("pricing.faq.items.subscription.question"),
    answer: t("pricing.faq.items.subscription.answer"),
  },
  {
    question: t("pricing.faq.items.oneTimeExpire.question"),
    answer: t("pricing.faq.items.oneTimeExpire.answer"),
  },
  {
    question: t("pricing.faq.items.subscriptionCredits.question"),
    answer: t("pricing.faq.items.subscriptionCredits.answer"),
  },
  {
    question: t("pricing.faq.items.cancel.question"),
    answer: t("pricing.faq.items.cancel.answer"),
  },
  {
    question: t("pricing.faq.items.features.question"),
    answer: t("pricing.faq.items.features.answer"),
  },
  {
    question: t("pricing.faq.items.runOut.question"),
    answer: t("pricing.faq.items.runOut.answer"),
  },
  {
    question: t("pricing.faq.items.models.question"),
    answer: t("pricing.faq.items.models.answer", { percent: GLM_SAVING_PERCENT }),
  },
  {
    question: t("pricing.faq.items.switch.question"),
    answer: t("pricing.faq.items.switch.answer"),
  },
];
